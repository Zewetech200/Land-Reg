require("@nomicfoundation/hardhat-toolbox");

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
    solidity: "0.8.24",
    networks: {
        ganache: {
            url: "http://127.0.0.1:7545",
            accounts: ["0xfc59423338aceccd373594bd7b1a139f52c88c975395e1d75c0edb52b311fc09"]
        }
    }
};
