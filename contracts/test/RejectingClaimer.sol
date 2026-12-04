// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {SponsoredFaucet} from "../SponsoredFaucet.sol";

// Test helper: claims from the faucet but refuses to receive native tokens.
contract RejectingClaimer {
    function claim(SponsoredFaucet faucet) external {
        faucet.claim();
    }

    receive() external payable {
        revert("no thanks");
    }
}
