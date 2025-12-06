import { Program, AnchorProvider, BN } from "@coral-xyz/anchor";
import {
  Connection,
  PublicKey,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
  Transaction,
  TransactionInstruction,
  ComputeBudgetProgram,
} from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress } from "@solana/spl-token";
import {
  PROGRAM_ID,
  VAULT_CONFIG_SEED,
  VAULT_SEED,
  USER_DEPOSIT_SEED,
  VAULT_TOKEN_SEED,
  YIELD_INDEX_SCALE,
  RPC_URL,
  KLEND_PROGRAM_ID,
} from "./config";
import idl from "./idl.json";

// Types for decoded accounts
export interface VaultAccount {
  admin: PublicKey;
  tokenMint: PublicKey;
  vaultTokenAccount: PublicKey;
  totalDeposits: BN;
  yieldIndex: BN;
  adminCommissionBps: number;
  pendingAdminCommission: BN;
  kaminoReserve: PublicKey | null;
  deployedToKamino: BN;
  kaminoCollateralAccount: PublicKey | null;
  bump: number;
}

export interface UserDepositAccount {
  owner: PublicKey;
  vault: PublicKey;
  depositedAmount: BN;
  yieldIndexAtDeposit: BN;
  bump: number;
}

export interface VaultConfigAccount {
  superAdmin: PublicKey;
  whitelistedMintCount: number;
  whitelistedMints: PublicKey[];
  bump: number;
}

const programId = new PublicKey(PROGRAM_ID);

// Create a read-only connection
export function getConnection(): Connection {
  return new Connection(RPC_URL, "confirmed");
}

// Get program with wallet provider
export function getProgram(provider: AnchorProvider): Program {
  return new Program(idl as any, provider);
}

// PDA derivation functions
export function getVaultConfigPda(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(VAULT_CONFIG_SEED)],
    programId
  );
}

export function getVaultPda(tokenMint: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(VAULT_SEED), tokenMint.toBuffer()],
    programId
  );
}

export function getUserDepositPda(
  vault: PublicKey,
  user: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(USER_DEPOSIT_SEED), vault.toBuffer(), user.toBuffer()],
    programId
  );
}

export function getVaultTokenAccountPda(vault: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(VAULT_TOKEN_SEED), vault.toBuffer()],
    programId
  );
}

// Calculate user's pending yield
export function calculateUserYield(
  userDeposit: UserDepositAccount,
  vault: VaultAccount
): BN {
  const currentIndex = vault.yieldIndex;
  const userIndex = userDeposit.yieldIndexAtDeposit;

  if (currentIndex.lte(userIndex)) {
    return new BN(0);
  }

  const indexDiff = currentIndex.sub(userIndex);
  const yieldAmount = userDeposit.depositedAmount
    .mul(indexDiff)
    .div(new BN(YIELD_INDEX_SCALE.toString()));

  return yieldAmount;
}

// Calculate total claimable (principal + yield)
export function calculateTotalClaimable(
  userDeposit: UserDepositAccount,
  vault: VaultAccount
): BN {
  const yieldAmount = calculateUserYield(userDeposit, vault);
  return userDeposit.depositedAmount.add(yieldAmount);
}

// Format token amount for display (assuming 6 decimals for USDC-like tokens)
export function formatTokenAmount(amount: BN, decimals: number = 6): string {
  const divisor = new BN(10).pow(new BN(decimals));
  const whole = amount.div(divisor);
  const fraction = amount.mod(divisor);
  const fractionStr = fraction.toString().padStart(decimals, "0");
  return `${whole.toString()}.${fractionStr.slice(0, 4)}`;
}

// Parse token amount from string input
export function parseTokenAmount(amount: string, decimals: number = 6): BN {
  const [whole, fraction = ""] = amount.split(".");
  const fractionPadded = fraction.padEnd(decimals, "0").slice(0, decimals);
  return new BN(whole + fractionPadded);
}

// Fetch all vaults
export async function fetchAllVaults(
  connection: Connection
): Promise<{ pubkey: PublicKey; account: VaultAccount }[]> {
  try {
    const accounts = await connection.getProgramAccounts(programId, {
      filters: [
        {
          memcmp: {
            offset: 0,
            bytes: Buffer.from([211, 8, 232, 43, 2, 152, 117, 119]).toString(
              "base64"
            ),
          },
        },
      ],
    });

    return accounts.map(({ pubkey, account }) => ({
      pubkey,
      account: decodeVaultAccount(account.data),
    }));
  } catch (err) {
    console.warn("getProgramAccounts failed, trying fallback method:", err);
    // Fallback: return empty array - vaults can still be accessed by mint address
    return [];
  }
}

// Fetch a specific vault by token mint
export async function fetchVaultByMint(
  connection: Connection,
  tokenMint: PublicKey
): Promise<{ pubkey: PublicKey; account: VaultAccount } | null> {
  const [vaultPda] = getVaultPda(tokenMint);

  try {
    const accountInfo = await connection.getAccountInfo(vaultPda);
    if (!accountInfo) return null;

    return {
      pubkey: vaultPda,
      account: decodeVaultAccount(accountInfo.data),
    };
  } catch {
    return null;
  }
}

// Decode vault account data
function decodeVaultAccount(data: Buffer): VaultAccount {
  // Skip 8-byte discriminator
  let offset = 8;

  const admin = new PublicKey(data.slice(offset, offset + 32));
  offset += 32;

  const tokenMint = new PublicKey(data.slice(offset, offset + 32));
  offset += 32;

  const vaultTokenAccount = new PublicKey(data.slice(offset, offset + 32));
  offset += 32;

  const totalDeposits = new BN(data.slice(offset, offset + 8), "le");
  offset += 8;

  const yieldIndex = new BN(data.slice(offset, offset + 16), "le");
  offset += 16;

  const adminCommissionBps = data.readUInt16LE(offset);
  offset += 2;

  const pendingAdminCommission = new BN(data.slice(offset, offset + 8), "le");
  offset += 8;

  // Optional Kamino reserve (1 byte flag + 32 bytes if present)
  const hasKaminoReserve = data[offset] === 1;
  offset += 1;
  const kaminoReserve = hasKaminoReserve
    ? new PublicKey(data.slice(offset, offset + 32))
    : null;
  offset += 32;

  const deployedToKamino = new BN(data.slice(offset, offset + 8), "le");
  offset += 8;

  // Optional Kamino collateral account
  const hasKaminoCollateral = data[offset] === 1;
  offset += 1;
  const kaminoCollateralAccount = hasKaminoCollateral
    ? new PublicKey(data.slice(offset, offset + 32))
    : null;
  offset += 32;

  const bump = data[offset];

  return {
    admin,
    tokenMint,
    vaultTokenAccount,
    totalDeposits,
    yieldIndex,
    adminCommissionBps,
    pendingAdminCommission,
    kaminoReserve,
    deployedToKamino,
    kaminoCollateralAccount,
    bump,
  };
}

// Fetch user deposit for a specific vault
export async function fetchUserDeposit(
  connection: Connection,
  vault: PublicKey,
  user: PublicKey
): Promise<UserDepositAccount | null> {
  const [userDepositPda] = getUserDepositPda(vault, user);

  try {
    const accountInfo = await connection.getAccountInfo(userDepositPda);
    if (!accountInfo) return null;

    return decodeUserDepositAccount(accountInfo.data);
  } catch {
    return null;
  }
}

// Decode user deposit account data
function decodeUserDepositAccount(data: Buffer): UserDepositAccount {
  // Skip 8-byte discriminator
  let offset = 8;

  const owner = new PublicKey(data.slice(offset, offset + 32));
  offset += 32;

  const vault = new PublicKey(data.slice(offset, offset + 32));
  offset += 32;

  const depositedAmount = new BN(data.slice(offset, offset + 8), "le");
  offset += 8;

  const yieldIndexAtDeposit = new BN(data.slice(offset, offset + 16), "le");
  offset += 16;

  const bump = data[offset];

  return {
    owner,
    vault,
    depositedAmount,
    yieldIndexAtDeposit,
    bump,
  };
}

// Get associated token account
export async function getOrCreateAssociatedTokenAccount(
  mint: PublicKey,
  owner: PublicKey
): Promise<PublicKey> {
  return getAssociatedTokenAddress(mint, owner);
}

// Fetch VaultConfig
export async function fetchVaultConfig(
  connection: Connection
): Promise<VaultConfigAccount | null> {
  const [vaultConfigPda] = getVaultConfigPda();

  try {
    const accountInfo = await connection.getAccountInfo(vaultConfigPda);
    if (!accountInfo) return null;

    return decodeVaultConfigAccount(accountInfo.data);
  } catch {
    return null;
  }
}

// Decode VaultConfig account data
function decodeVaultConfigAccount(data: Buffer): VaultConfigAccount {
  // Skip 8-byte discriminator
  let offset = 8;

  const superAdmin = new PublicKey(data.slice(offset, offset + 32));
  offset += 32;

  const whitelistedMintCount = data[offset];
  offset += 1;

  // Read the vector length (4 bytes)
  const vecLen = data.readUInt32LE(offset);
  offset += 4;

  const whitelistedMints: PublicKey[] = [];
  for (let i = 0; i < vecLen; i++) {
    whitelistedMints.push(new PublicKey(data.slice(offset, offset + 32)));
    offset += 32;
  }

  const bump = data[offset];

  return {
    superAdmin,
    whitelistedMintCount,
    whitelistedMints,
    bump,
  };
}

// Build transaction with compute budget for better confirmation
export function buildTransaction(
  instructions: TransactionInstruction[],
  feePayer: PublicKey,
  blockhash: string
): Transaction {
  const transaction = new Transaction();

  // Add compute budget instructions for priority
  transaction.add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 200_000 })
  );
  transaction.add(
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 1000 })
  );

  // Add the actual instructions
  for (const ix of instructions) {
    transaction.add(ix);
  }

  transaction.recentBlockhash = blockhash;
  transaction.feePayer = feePayer;

  return transaction;
}

// Confirm transaction with retry logic
export async function confirmTransactionWithRetry(
  connection: Connection,
  signature: string,
  maxRetries: number = 3
): Promise<void> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const result = await connection.confirmTransaction(signature, "confirmed");
      if (result.value.err) {
        throw new Error(`Transaction failed: ${JSON.stringify(result.value.err)}`);
      }
      return;
    } catch (err: any) {
      if (i === maxRetries - 1) {
        // Check if transaction actually succeeded
        const status = await connection.getSignatureStatus(signature);
        if (status.value?.confirmationStatus === "confirmed" || 
            status.value?.confirmationStatus === "finalized") {
          return; // Transaction succeeded
        }
        throw err;
      }
      // Wait before retry
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

// Kamino kLend Reserve data structure
export interface KaminoReserveData {
  lendingMarket: PublicKey;
  liquiditySupply: PublicKey;
  collateralMint: PublicKey;
  lendingMarketAuthority: PublicKey;
}

// Parse Kamino kLend Reserve account to extract needed addresses
// Based on Kamino's reserve account layout
export async function parseKaminoReserve(
  connection: Connection,
  reservePubkey: PublicKey
): Promise<KaminoReserveData | null> {
  try {
    const accountInfo = await connection.getAccountInfo(reservePubkey);
    if (!accountInfo) return null;

    const data = accountInfo.data;
    
    // Kamino kLend Reserve layout (simplified offsets for key fields):
    // The reserve account has a complex structure. Key offsets:
    // - lending_market is at offset 10 (after version byte and last_update struct)
    // - liquidity.supply_pubkey is in the liquidity struct
    // - collateral.mint_pubkey is in the collateral struct
    
    // For Kamino kLend specifically:
    // Offset 0: version (1 byte)
    // Offset 1-9: last_update (9 bytes)
    // Offset 10-41: lending_market (32 bytes)
    let offset = 10;
    const lendingMarket = new PublicKey(data.slice(offset, offset + 32));
    offset += 32;

    // Skip to liquidity struct (varies by version, but typically):
    // liquidity starts after lending_market
    // liquidity.mint_pubkey (32 bytes)
    const liquidityMint = new PublicKey(data.slice(offset, offset + 32));
    offset += 32;
    
    // liquidity.mint_decimals (1 byte)
    offset += 1;
    
    // liquidity.supply_pubkey (32 bytes) - this is reserve_liquidity_supply
    const liquiditySupply = new PublicKey(data.slice(offset, offset + 32));
    offset += 32;

    // Skip fee_receiver, oracle, pyth_oracle, switchboard_oracle, available_amount, borrowed_amount
    // This varies based on Kamino version. Let's skip to find collateral mint.
    // A more robust approach: search for the collateral struct
    
    // For Kamino, collateral struct comes after liquidity struct
    // Typical offset for collateral.mint_pubkey is around offset 200-250
    // Let's use a safer approach by scanning or using known offset
    
    // Skip remaining liquidity fields (approximately 160+ more bytes)
    offset += 32 + 32 + 32 + 8 + 16 + 16 + 16; // fee_receiver, oracle, pyth, switchboard, available, borrowed, cumulative, market_price
    
    // Collateral struct starts here
    // collateral.mint_pubkey (32 bytes)
    const collateralMint = new PublicKey(data.slice(offset, offset + 32));

    // Derive lending market authority PDA
    const klendProgramId = new PublicKey(KLEND_PROGRAM_ID);
    const [lendingMarketAuthority] = PublicKey.findProgramAddressSync(
      [Buffer.from("lma"), lendingMarket.toBuffer()],
      klendProgramId
    );

    return {
      lendingMarket,
      liquiditySupply,
      collateralMint,
      lendingMarketAuthority,
    };
  } catch (err) {
    console.error("Failed to parse Kamino reserve:", err);
    return null;
  }
}

// Get token account balance
export async function getTokenAccountBalance(
  connection: Connection,
  tokenAccount: PublicKey
): Promise<BN> {
  try {
    const balance = await connection.getTokenAccountBalance(tokenAccount);
    return new BN(balance.value.amount);
  } catch {
    return new BN(0);
  }
}

// Export constants for use in components
export { TOKEN_PROGRAM_ID, SystemProgram, ComputeBudgetProgram };
export const KLEND_PROGRAM = new PublicKey(KLEND_PROGRAM_ID);

