// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

contract Stablecoin is ERC20, Ownable, Pausable {
    mapping(address => bool) public frozen;

    event Mint(address indexed to, uint256 amount);
    event Burn(address indexed from, uint256 amount);
    event Freeze(address indexed account);
    event Unfreeze(address indexed account);

    constructor(
        string memory name,
        string memory symbol,
        uint256 initialSupply
    ) ERC20(name, symbol) Ownable(msg.sender) {
        if (initialSupply > 0) {
            _mint(msg.sender, initialSupply);
        }
    }

    // Mint new tokens (only owner)
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
        emit Mint(to, amount);
    }

    // Burn tokens from caller's balance (only owner)
    function burn(uint256 amount) external onlyOwner {
        _burn(msg.sender, amount);
        emit Burn(msg.sender, amount);
    }

    // Freeze an account (only owner)
    function freeze(address account) external onlyOwner {
        frozen[account] = true;
        emit Freeze(account);
    }

    // Unfreeze an account (only owner)
    function unfreeze(address account) external onlyOwner {
        frozen[account] = false;
        emit Unfreeze(account);
    }

    // Pause all token transfers (only owner)
    function pause() external onlyOwner {
        _pause();
    }

    // Unpause token transfers (only owner)
    function unpause() external onlyOwner {
        _unpause();
    }

    // Override _update to include freeze and pause checks
    function _update(
        address from,
        address to,
        uint256 value
    ) internal override whenNotPaused {
        require(!frozen[from] && !frozen[to], "Account frozen");
        super._update(from, to, value);
    }

    // Prevent renouncing ownership
    function renounceOwnership() public view override onlyOwner {
        revert("Cannot renounce ownership");
    }
}