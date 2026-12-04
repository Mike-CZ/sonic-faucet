// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

/// @notice The part of Sonic's SubsidiesRegistry
/// (0x7d0E23398b6CA0eC7Cdb5b5Aad7F1b11215012d2 on mainnet and testnet) that a
/// sponsor needs. Signatures were checked against the live implementation (v4.0.6).
interface ISubsidiesRegistry {
    /// Adds msg.value to the fund `fundId`.
    function sponsor(bytes32 fundId) external payable;

    /// Withdraws the sender's share of `fundId`. Must be sent with a non-zero gas price.
    function withdraw(bytes32 fundId, uint256 amount) external;

    function getAvailableFunds(bytes32 fundId) external view returns (uint256);

    /// keccak256(abi.encodePacked("o", to, bytes4(callData[:4]))): the fund that covers
    /// only calls of one function on `to`. Zero for contract creation or calldata < 4 bytes.
    function operationSponsorshipFundId(address to, bytes calldata callData) external view returns (bytes32);
}
