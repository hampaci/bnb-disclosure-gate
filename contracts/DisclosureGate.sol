// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint64, euint128, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {CoprocessorConfig} from "@fhevm/solidity/lib/Impl.sol";
import {GateMath} from "./GateMath.sol";

/// @notice Four encrypted cohort values with a linear-inference gate on releases.
/// @dev This deployment config is intentionally pinned to Zama's BSC testnet
///      contracts because the installed 0.13.4 ZamaMultiChainConfig does not
///      yet route chain ID 97. No plaintext cohort value is exposed here.
contract DisclosureGate {
    uint256 public constant BSC_TESTNET_CHAIN_ID = 97;
    uint8 public constant COHORT_COUNT = 4;

    address public immutable owner;
    bool public initialized;
    euint64[4] private _cohortValues;
    GateMath.Basis private _basis;
    uint8[] private _releasedMasks;
    euint128[] private _releasedSums;

    error WrongChain(uint256 chainId);
    error ZeroOwner();
    error OnlyOwner();
    error AlreadyInitialized();
    error NotInitialized();
    error InvalidMask(uint8 mask);
    error UnsafeDisclosure(uint8 exposedMask);
    error RedundantDisclosure();

    event DatasetInitialized(address indexed owner);
    event AggregateReleased(uint256 indexed releaseId, uint8 mask, bytes32 encryptedHandle);

    modifier onlyOwner() {
        if (msg.sender != owner) revert OnlyOwner();
        _;
    }

    constructor(address owner_) {
        if (block.chainid != BSC_TESTNET_CHAIN_ID) revert WrongChain(block.chainid);
        if (owner_ == address(0)) revert ZeroOwner();
        owner = owner_;

        FHE.setCoprocessor(
            CoprocessorConfig({
                ACLAddress: 0x9Adac873Ae2f737AF011f0778305Cff0B220ac36,
                CoprocessorAddress: 0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08,
                KMSVerifierAddress: 0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB
            })
        );
    }

    /// @notice Initialize each of the four encrypted values exactly once.
    function initialize(
        externalEuint64[4] calldata encryptedValues,
        bytes[4] calldata inputProofs
    ) external onlyOwner {
        if (initialized) revert AlreadyInitialized();

        for (uint8 i; i < COHORT_COUNT; ++i) {
            _cohortValues[i] = FHE.fromExternal(encryptedValues[i], inputProofs[i]);
            FHE.allowThis(_cohortValues[i]);
        }

        initialized = true;
        emit DatasetInitialized(owner);
    }

    /// @notice Check a proposed cohort mask without changing state.
    /// @return safe No individual unit vector is recoverable from prior+candidate sums.
    /// @return exposedMask Bits for any cohort amount that becomes linearly recoverable.
    /// @return redundant Candidate aggregate adds no independent equation.
    function preview(uint8 mask)
        external
        view
        returns (bool safe, uint8 exposedMask, bool redundant)
    {
        _validateMask(mask);
        (safe, exposedMask, redundant,) = GateMath.preview(_basis, mask);
    }

    /// @notice Publish only an aggregate whose release cannot isolate any one cohort.
    function release(uint8 mask) external onlyOwner returns (uint256 releaseId) {
        if (!initialized) revert NotInitialized();
        _validateMask(mask);

        (bool safe, uint8 exposedMask, bool redundant, GateMath.Basis memory trial) =
            GateMath.preview(_basis, mask);
        if (!safe) revert UnsafeDisclosure(exposedMask);
        if (redundant) revert RedundantDisclosure();

        // Widen each encrypted uint64 before addition: 4*(2^64-1) fits in uint128.
        bool hasSum;
        euint128 total;
        for (uint8 i; i < COHORT_COUNT; ++i) {
            if ((mask & (uint8(1) << i)) == 0) continue;
            euint128 widened = FHE.asEuint128(_cohortValues[i]);
            total = hasSum ? FHE.add(total, widened) : widened;
            hasSum = true;
        }

        FHE.allowThis(total);
        FHE.makePubliclyDecryptable(total);
        _basis = trial;
        releaseId = _releasedMasks.length;
        _releasedMasks.push(mask);
        _releasedSums.push(total);

        emit AggregateReleased(releaseId, mask, euint128.unwrap(total));
    }

    function releaseCount() external view returns (uint256) {
        return _releasedMasks.length;
    }

    /// @notice Exposes the public query history and encrypted output handle only.
    function releaseRecord(uint256 releaseId) external view returns (uint8 mask, bytes32 handle) {
        return (_releasedMasks[releaseId], euint128.unwrap(_releasedSums[releaseId]));
    }

    function _validateMask(uint8 mask) private pure {
        if (mask == 0 || (mask & ~GateMath.VALID_MASK) != 0) revert InvalidMask(mask);
    }
}
