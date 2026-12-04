import { HardhatUserConfig } from 'hardhat/config';
import '@nomicfoundation/hardhat-toolbox';
import * as dotenv from 'dotenv';

dotenv.config();

const config: HardhatUserConfig = {
  solidity: {
    version: '0.8.27',
    settings: {
      evmVersion: 'cancun',
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    // A zero base fee lets local tests send gas-price-0 transactions, which is
    // what a sponsored transaction looks like from inside the contract.
    hardhat: { initialBaseFeePerGas: 0 },
    testnet: {
      url: 'https://rpc.testnet.soniclabs.com',
      chainId: 14601,
      accounts: process.env.TESTNET_PRIVATE_KEY_DEPLOY ? [process.env.TESTNET_PRIVATE_KEY_DEPLOY] : [],
    },
  },
  // Sonicscan runs on Etherscan: one etherscan.io key works through the v2 API.
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY ?? '',
    customChains: [
      {
        network: 'testnet',
        chainId: 14601,
        urls: {
          apiURL: 'https://api.etherscan.io/v2/api?chainid=14601',
          browserURL: 'https://testnet.sonicscan.org',
        },
      },
    ],
  },
  sourcify: { enabled: false },
};

export default config;
