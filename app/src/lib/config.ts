import { clusterApiUrl } from "@solana/web3.js";

export type Network = "localhost" | "devnet" | "mainnet";

export const NETWORK: Network =
  (process.env.NEXT_PUBLIC_NETWORK as Network) || "devnet";

export const RPC_URLS: Record<Network, string> = {
  localhost: "http://127.0.0.1:8899",
  devnet: clusterApiUrl("devnet"),
  mainnet: clusterApiUrl("mainnet-beta"),
};

export const RPC_URL = RPC_URLS[NETWORK];

export const PROGRAM_ID = "AbMAoZDvw2ZyPtikENJz3uLvZP1rxVxWHWp4x7N4UoHa";

// Yield index scale factor (1e18)
export const YIELD_INDEX_SCALE = BigInt("1000000000000000000");

// PDA seeds
export const VAULT_CONFIG_SEED = "vault_config";
export const VAULT_SEED = "vault";
export const USER_DEPOSIT_SEED = "user_deposit";
export const VAULT_TOKEN_SEED = "vault_token";

// Kamino kLend Program ID
export const KLEND_PROGRAM_ID = "KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD";


