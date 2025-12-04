// SPDX-License-Identifier: MIT
pragma solidity >=0.6.0 <0.8.0;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract Poster {
    address public tokenAddress;
    uint256 public threshold;
    address public owner;
    
    event NewPost(address indexed user, string content, string indexed tag);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event TokenAddressChanged(address oldTokenAddress, address newTokenAddress);
    event ThresholdChanged(uint256 oldThreshold, uint256 newThreshold);
    
    constructor(address _tokenAddress, uint256 _threshold) public {
        require(_tokenAddress != address(0), "Poster: token address cannot be zero");
        tokenAddress = _tokenAddress;
        threshold = _threshold;
        owner = msg.sender;
        emit OwnershipTransferred(address(0), owner);
    }
    
    modifier onlyOwner() {
        require(owner == msg.sender, "Ownable: caller is not the owner");
        _;
    }
    
    function transferOwnership(address _newOwner) public virtual onlyOwner {
        require(_newOwner != address(0), "Ownable: new owner is the zero address");
        address oldOwner = owner;
        owner = _newOwner;
        emit OwnershipTransferred(oldOwner, _newOwner);
    }
    
    function setTokenAddress(address _newTokenAddress) public onlyOwner {
        require(_newTokenAddress != address(0), "Poster: new token address cannot be zero");
        address oldTokenAddress = tokenAddress;
        tokenAddress = _newTokenAddress;
        emit TokenAddressChanged(oldTokenAddress, _newTokenAddress);
    }
    
    function setThreshold(uint256 _newThreshold) public onlyOwner {
        uint256 oldThreshold = threshold;
        threshold = _newThreshold;
        emit ThresholdChanged(oldThreshold, _newThreshold);
    }

    function post(string memory content, string memory tag) public {
        IERC20 token = IERC20(tokenAddress);
        uint256 balance = token.balanceOf(msg.sender);
        require(balance >= threshold, "Poster: not enough tokens");
        
        emit NewPost(msg.sender, content, tag);
    }
}