// SPDX-License-Identifier: MIT                                                                                                                                                   
pragma solidity ^0.8.0;

contract LandRegistry {
    struct Land {
        uint256 id;
        string location;
        uint256 area;
        uint256 price;
        address payable owner;
        bool registered;
        bool verified;
    }

    mapping(uint256 => Land) public lands;
    uint256 public landCount;
    address public admin;

    event LandRegistered(uint256 indexed id, string location, uint256 area, uint256 price, address indexed owner);
    event LandPurchased(uint256 indexed id, address indexed oldOwner, address indexed newOwner, uint256 price);
    event LandVerified(uint256 indexed id);

    constructor() {
        admin = msg.sender;
    }

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can perform this action");
        _;
    }

    function registerLand(string memory _location, uint256 _area, uint256 _price) public {
        landCount++;
        // verified is false by default
        lands[landCount] = Land(landCount, _location, _area, _price, payable(msg.sender), true, false);
        emit LandRegistered(landCount, _location, _area, _price, msg.sender);
    }

    function verifyLand(uint256 _id) public onlyAdmin {
        require(_id > 0 && _id <= landCount, "Invalid land ID");
        lands[_id].verified = true;
        emit LandVerified(_id);
    }

    function buyLand(uint256 _id) public payable {
        Land storage land = lands[_id];
        require(land.registered, "Land not registered");
        require(land.verified, "Land not verified by admin");
        require(msg.value >= land.price, "Insufficient funds");
        require(land.owner != msg.sender, "Cannot buy your own land");

        address payable oldOwner = land.owner;
        land.owner = payable(msg.sender);
        land.registered = false; // Mark as not for sale
        land.verified = false; // Reset verification on transfer (optional, but safer)

        oldOwner.transfer(msg.value);

        emit LandPurchased(_id, oldOwner, msg.sender, land.price);
    }

    function resellLand(uint256 _id, uint256 _newPrice) public {
        Land storage land = lands[_id];
        require(land.owner == msg.sender, "Only owner can resell");
        
        land.price = _newPrice;
        land.registered = true;
        land.verified = false; // Requires admin re-verification
        
        emit LandRegistered(_id, land.location, land.area, _newPrice, msg.sender);
    }
}
