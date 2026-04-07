// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

contract MockV3Aggregator {
    uint8 public decimals;
    int256 public latestAnswer;
    uint256 public latestTimestamp;

    constructor(uint8 _decimals, int256 _initialAnswer) {
        decimals = _decimals;
        latestAnswer = _initialAnswer;
        latestTimestamp = block.timestamp;
    }

    function latestRoundData()
        external
        view
        returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)
    {
        return (0, latestAnswer, 0, block.timestamp, 0);
    }

    function updateAnswer(int256 _newAnswer) external {
        latestAnswer = _newAnswer;
        latestTimestamp = block.timestamp;
    }
}