// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title SponsoredFaucet
/// @notice Faucet for Sonic gas subsidies. A user with an empty wallet
/// sends `claim()` with a zero gas price; the SubsidiesRegistry pays the gas from
/// the claim() operation fund (keccak256(abi.encodePacked("o", faucet, claim.selector)))
/// and the faucet sends `amount` native tokens to the sender.
/// @dev The fund pays for reverted claims too, so `claim` runs its cheapest
/// checks first and uses custom errors.
contract SponsoredFaucet is Ownable {
    uint256 public amount;
    uint256 public cooldown;
    mapping(address => uint256) public lastClaim;

    event Claimed(address indexed recipient, uint256 amount);
    event Funded(address indexed from, uint256 amount);
    event AmountUpdated(uint256 amount);
    event CooldownUpdated(uint256 cooldown);
    event Withdrawn(address indexed to, uint256 amount);

    error CooldownActive(uint256 availableAt);
    error FaucetEmpty();
    error TransferFailed();

    constructor(address owner_, uint256 amount_, uint256 cooldown_) Ownable(owner_) {
        amount = amount_;
        cooldown = cooldown_;
    }

    /// @notice Sends `amount` native tokens to the caller, once per `cooldown` per
    /// address. Works both sponsored (zero gas price) and with the caller paying gas.
    function claim() external {
        uint256 last = lastClaim[msg.sender];
        if (last != 0 && block.timestamp < last + cooldown) {
            revert CooldownActive(last + cooldown);
        }

        uint256 value = amount;
        if (address(this).balance < value) revert FaucetEmpty();

        lastClaim[msg.sender] = block.timestamp;
        (bool ok, ) = msg.sender.call{value: value}("");
        if (!ok) revert TransferFailed();

        emit Claimed(msg.sender, value);
    }

    receive() external payable {
        emit Funded(msg.sender, msg.value);
    }

    function setAmount(uint256 amount_) external onlyOwner {
        amount = amount_;
        emit AmountUpdated(amount_);
    }

    function setCooldown(uint256 cooldown_) external onlyOwner {
        cooldown = cooldown_;
        emit CooldownUpdated(cooldown_);
    }

    function withdraw(address payable to, uint256 value) external onlyOwner {
        (bool ok, ) = to.call{value: value}("");
        if (!ok) revert TransferFailed();
        emit Withdrawn(to, value);
    }
}
