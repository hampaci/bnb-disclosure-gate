// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

/// @notice Exact linear-span checks for four public cohort dimensions.
/// @dev Masks are 4-bit 0/1 rows. Arithmetic is over F_65521. Every minor of
///      a 4x4 binary matrix has absolute determinant at most 3, so its rank
///      over F_65521 is the same as its rank over Q for these inputs.
library GateMath {
    uint32 internal constant PRIME = 65_521;
    uint8 internal constant VALID_MASK = 0x0f;

    struct Basis {
        // Row indexed by pivot column; rows are kept in reduced echelon form.
        uint32[4][4] rows;
        uint8 pivots;
    }

    error InvalidMask(uint8 mask);

    /// @notice Add one query mask to a basis and report if it adds information.
    function insert(Basis memory basis, uint8 mask) internal pure returns (bool redundant) {
        if (mask == 0 || (mask & ~VALID_MASK) != 0) revert InvalidMask(mask);

        uint32[4] memory row;
        for (uint8 col; col < 4; ++col) {
            if ((mask & (uint8(1) << col)) != 0) row[col] = 1;
        }

        // Eliminate existing pivots from the candidate row.
        for (uint8 pivot; pivot < 4; ++pivot) {
            if ((basis.pivots & (uint8(1) << pivot)) == 0) continue;
            uint32 factor = row[pivot];
            if (factor != 0) _subtractScaled(row, basis.rows[pivot], factor);
        }

        uint8 newPivot = 4;
        for (uint8 col; col < 4; ++col) {
            if (row[col] != 0) {
                newPivot = col;
                break;
            }
        }
        if (newPivot == 4) return true;

        uint32 inverse = _powMod(row[newPivot], PRIME - 2);
        for (uint8 col; col < 4; ++col) {
            row[col] = uint32((uint256(row[col]) * inverse) % PRIME);
        }

        // Clear this pivot from existing rows, keeping the basis reduced.
        for (uint8 pivot; pivot < 4; ++pivot) {
            if ((basis.pivots & (uint8(1) << pivot)) == 0) continue;
            uint32 factor = basis.rows[pivot][newPivot];
            if (factor != 0) _subtractScaled(basis.rows[pivot], row, factor);
        }

        for (uint8 col; col < 4; ++col) basis.rows[newPivot][col] = row[col];
        basis.pivots |= uint8(1) << newPivot;
        return false;
    }

    /// @notice Return the bits whose unit vectors are in the query row span.
    function exposedUnits(Basis memory basis) internal pure returns (uint8 exposedMask) {
        for (uint8 unit; unit < 4; ++unit) {
            uint32[4] memory candidate;
            candidate[unit] = 1;
            for (uint8 pivot; pivot < 4; ++pivot) {
                if ((basis.pivots & (uint8(1) << pivot)) == 0) continue;
                uint32 factor = candidate[pivot];
                if (factor != 0) _subtractScaled(candidate, basis.rows[pivot], factor);
            }
            if (_isZero(candidate)) exposedMask |= uint8(1) << unit;
        }
    }

    /// @notice Test a candidate against a copy of the previously accepted basis.
    function preview(Basis memory basis, uint8 mask)
        internal
        pure
        returns (bool safe, uint8 exposedMask, bool redundant, Basis memory trial)
    {
        trial = basis;
        redundant = insert(trial, mask);
        exposedMask = exposedUnits(trial);
        safe = exposedMask == 0;
    }

    function _subtractScaled(uint32[4] memory target, uint32[4] memory source, uint32 factor)
        private
        pure
    {
        for (uint8 col; col < 4; ++col) {
            uint256 product = (uint256(factor) * source[col]) % PRIME;
            target[col] = uint32((uint256(target[col]) + PRIME - product) % PRIME);
        }
    }

    function _isZero(uint32[4] memory row) private pure returns (bool) {
        return row[0] == 0 && row[1] == 0 && row[2] == 0 && row[3] == 0;
    }

    function _powMod(uint32 value, uint32 exponent) private pure returns (uint32 result) {
        uint256 base = value;
        uint256 power = exponent;
        uint256 accumulator = 1;
        while (power != 0) {
            if ((power & 1) != 0) accumulator = (accumulator * base) % PRIME;
            base = (base * base) % PRIME;
            power >>= 1;
        }
        return uint32(accumulator);
    }
}

/// @notice Pure-EVM test surface; this contract does not need FHE host contracts.
contract GateHarness {
    function preview(uint8[] calldata priorMasks, uint8 candidate)
        external
        pure
        returns (bool safe, uint8 exposedMask, bool redundant)
    {
        GateMath.Basis memory basis;
        for (uint256 i; i < priorMasks.length; ++i) GateMath.insert(basis, priorMasks[i]);
        (safe, exposedMask, redundant,) = GateMath.preview(basis, candidate);
    }
}
