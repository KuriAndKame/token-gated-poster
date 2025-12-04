// SPDX-License-Identifier: MIT
pragma solidity >=0.6.0 <0.8.0;

contract SimpleStorage {
    uint256 public _storedData;
    
    event ValueChanged(address indexed changer, uint256 newValue);
    
    function set(uint256 x) public {
        _storedData = x;
        emit ValueChanged(msg.sender, x);
    }
    
    function get() public view returns (uint256) {
        return _storedData;
    }
}