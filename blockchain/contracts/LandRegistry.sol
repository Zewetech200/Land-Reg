// SPDX-License-Identifier: MIT                                                                                                                                                   
pragma solidity 0.8.35;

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
    address public immutable admin;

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

    function registerLand(string memory location, uint256 area, uint256 price) public {
        landCount++;
        // verified is false by default
        lands[landCount] = Land(landCount, location, area, price, payable(msg.sender), true, false);
        emit LandRegistered(landCount, location, area, price, msg.sender);
    }

    function verifyLand(uint256 id) public onlyAdmin {
        require(id > 0 && id <= landCount, "Invalid land ID");
        lands[id].verified = true;
        emit LandVerified(id);
    }

    function buyLand(uint256 id) public payable {
        Land storage land = lands[id];
        require(land.registered, "Land not registered");
        require(land.verified, "Land not verified by admin");
        require(msg.value >= land.price, "Insufficient funds");
        require(land.owner != msg.sender, "Cannot buy your own land");

        address payable oldOwner = land.owner;
        uint256 price = land.price;
        land.owner = payable(msg.sender);
        land.registered = false; // Mark as not for sale
        land.verified = false; // Reset verification on transfer (optional, but safer)

        emit LandPurchased(id, oldOwner, msg.sender, price);

        // slither-disable-next-line low-level-calls
        (bool success, ) = oldOwner.call{value: msg.value}("");
        require(success, "Transfer failed");
    }

    function resellLand(uint256 id, uint256 newPrice) public {
        Land storage land = lands[id];
        require(land.owner == msg.sender, "Only owner can resell");
        
        land.price = newPrice;
        land.registered = true;
        land.verified = false; // Requires admin re-verification
        
        emit LandRegistered(id, land.location, land.area, newPrice, msg.sender);
    }
}
