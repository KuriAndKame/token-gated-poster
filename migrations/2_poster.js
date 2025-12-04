const Poster = artifacts.require("Poster");

//module.exports = function (deployer) {
  //  deployer.deploy(Poster, "0x0000000000000000000000000000000000000000", 0);
//};

module.exports = async function (deployer, network, accounts) {
    
    const TOKEN_ADDRESS = "0xA3A6919efBD7DC2aBf4BB175dd77b03F01876371"; 
    
    // Порог: 10 токенов с учетом decimals (10 * 10^18)
    const THRESHOLD = web3.utils.toWei("10", "ether");
    
    // Ваш адрес в MetaMask (замените на ваш реальный адрес)
    const MY_METAMASK_ADDRESS = "0xa6595E2F7e1665FbC1bC121E952077F64cEa419F"; 
    
    console.log("Deploying Poster contract...");
    console.log("Token address:", TOKEN_ADDRESS);
    console.log("Threshold:", THRESHOLD);
    console.log("Initial owner (deployer):", accounts[0]);
    console.log("New owner (MetaMask):", MY_METAMASK_ADDRESS);
    
    // 1. Развертываем контракт Poster
    await deployer.deploy(Poster, TOKEN_ADDRESS, THRESHOLD);
    const posterInstance = await Poster.deployed();
    
    console.log("Poster deployed at:", posterInstance.address);
    
    // 2. Передаем владение на ваш адрес в MetaMask
    if (MY_METAMASK_ADDRESS !== "0xa6595E2F7e1665FbC1bC121E952077F64cEa419F" && MY_METAMASK_ADDRESS !== accounts[0]) {
        console.log("Transferring ownership to:", MY_METAMASK_ADDRESS);
        try {
            await posterInstance.transferOwnership(MY_METAMASK_ADDRESS, { from: accounts[0] });
            console.log("Ownership transferred successfully");
        } catch (error) {
            console.error("Error transferring ownership:", error.message);
        }
    } else {
        console.log("Skipping ownership transfer (address not set or same as deployer)");
    }
    
    // 3. После деплоя вам нужно будет вручную вызвать:
    //console.log("\nПосле развертывания ВРУЧНУЮ вызовите следующие функции:");
    //console.log("1. setTokenAddress(адрес_вашего_токена_из_работы_3)");
    //console.log("2. setThreshold(web3.utils.toWei('10', 'ether'))");
    console.log("\nИспользуйте адрес контракта Poster:", posterInstance.address);
};