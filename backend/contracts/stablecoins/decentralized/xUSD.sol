// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/*
* @title: xUSD Stable Coin
* Collateral: Exogenous protocol accepts only gold tokens (PAXG, XAUt)
* Minting: Algorithmic
* Relative Stability: Pegged to USD
* Contract governed by CDPEngine, ERC-20 implementation of stablecoin
*/
contract xUSD is ERC20, Ownable {

    event Mint(address indexed to, uint256 amount);
    event Burn(address indexed from, uint256 amount);

    constructor() ERC20("xUSD Stablecoin", "xUSD") Ownable(msg.sender) {}

    // Burn tokens from caller's balance (only owner)
    function burn(uint256 amount) external onlyOwner {
        _burn(msg.sender, amount);
        emit Burn(msg.sender, amount);
    }

    // Mint new tokens (only owner)
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
        emit Mint(to, amount);
    }

}