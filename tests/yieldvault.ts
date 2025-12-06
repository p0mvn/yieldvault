import * as anchor from "@coral-xyz/anchor";
import { Program, BN } from "@coral-xyz/anchor";
import { Yieldvault } from "../target/types/yieldvault";
import {
  Keypair,
  PublicKey,
  SystemProgram,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  createMint,
  createAccount,
  mintTo,
  getAccount,
  getOrCreateAssociatedTokenAccount,
} from "@solana/spl-token";
import { assert, expect } from "chai";

describe("yieldvault", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.yieldvault as Program<Yieldvault>;

  // Test accounts
  let superAdmin: Keypair;
  let vaultAdmin: Keypair;
  let user1: Keypair;
  let user2: Keypair;
  let tokenMint: PublicKey;
  let secondTokenMint: PublicKey;

  // PDAs
  let vaultConfigPda: PublicKey;
  let vaultPda: PublicKey;
  let vaultTokenAccountPda: PublicKey;

  // Constants
  const VAULT_CONFIG_SEED = Buffer.from("vault_config");
  const VAULT_SEED = Buffer.from("vault");
  const VAULT_TOKEN_ACCOUNT_SEED = Buffer.from("vault_token");
  const USER_DEPOSIT_SEED = Buffer.from("user_deposit");

  // Helper functions
  async function airdrop(pubkey: PublicKey, amount: number = 10) {
    const sig = await provider.connection.requestAirdrop(
      pubkey,
      amount * LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(sig);
  }

  async function createTestMint(authority: Keypair): Promise<PublicKey> {
    return await createMint(
      provider.connection,
      authority,
      authority.publicKey,
      null,
      6 // 6 decimals like USDC
    );
  }

  async function createTokenAccount(
    mint: PublicKey,
    owner: PublicKey,
    payer: Keypair
  ): Promise<PublicKey> {
    return await createAccount(provider.connection, payer, mint, owner);
  }

  async function mintTokens(
    mint: PublicKey,
    destination: PublicKey,
    authority: Keypair,
    amount: number
  ) {
    await mintTo(
      provider.connection,
      authority,
      mint,
      destination,
      authority,
      amount
    );
  }

  function findVaultConfigPda(): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [VAULT_CONFIG_SEED],
      program.programId
    );
  }

  function findVaultPda(mint: PublicKey): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [VAULT_SEED, mint.toBuffer()],
      program.programId
    );
  }

  function findVaultTokenAccountPda(vault: PublicKey): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [VAULT_TOKEN_ACCOUNT_SEED, vault.toBuffer()],
      program.programId
    );
  }

  function findUserDepositPda(
    vault: PublicKey,
    user: PublicKey
  ): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [USER_DEPOSIT_SEED, vault.toBuffer(), user.toBuffer()],
      program.programId
    );
  }

  // Setup before all tests
  before(async () => {
    superAdmin = Keypair.generate();
    vaultAdmin = Keypair.generate();
    user1 = Keypair.generate();
    user2 = Keypair.generate();

    // Airdrop SOL to all accounts
    await airdrop(superAdmin.publicKey);
    await airdrop(vaultAdmin.publicKey);
    await airdrop(user1.publicKey);
    await airdrop(user2.publicKey);

    // Create test token mints
    tokenMint = await createTestMint(superAdmin);
    secondTokenMint = await createTestMint(superAdmin);

    // Derive PDAs
    [vaultConfigPda] = findVaultConfigPda();
  });

  // ==================== CONFIG TESTS ====================
  describe("Config Management", () => {
    it("initializes config with whitelist", async () => {
      await program.methods
        .initializeConfig([tokenMint])
        .accounts({
          superAdmin: superAdmin.publicKey,
          vaultConfig: vaultConfigPda,
          systemProgram: SystemProgram.programId,
        })
        .signers([superAdmin])
        .rpc();

      const config = await program.account.vaultConfig.fetch(vaultConfigPda);
      assert.equal(
        config.superAdmin.toBase58(),
        superAdmin.publicKey.toBase58()
      );
      assert.equal(config.whitelistedMintCount, 1);
      assert.equal(config.whitelistedMints[0].toBase58(), tokenMint.toBase58());
    });

    it("adds mint to whitelist", async () => {
      await program.methods
        .updateWhitelist(secondTokenMint, { add: {} })
        .accounts({
          superAdmin: superAdmin.publicKey,
          vaultConfig: vaultConfigPda,
        })
        .signers([superAdmin])
        .rpc();

      const config = await program.account.vaultConfig.fetch(vaultConfigPda);
      assert.equal(config.whitelistedMintCount, 2);
      assert.isTrue(
        config.whitelistedMints.some(
          (m) => m.toBase58() === secondTokenMint.toBase58()
        )
      );
    });

    it("fails to add duplicate mint", async () => {
      try {
        await program.methods
          .updateWhitelist(tokenMint, { add: {} })
          .accounts({
            superAdmin: superAdmin.publicKey,
            vaultConfig: vaultConfigPda,
          })
          .signers([superAdmin])
          .rpc();
        assert.fail("Should have thrown error");
      } catch (err) {
        expect(err.message).to.include("MintAlreadyWhitelisted");
      }
    });

    it("removes mint from whitelist", async () => {
      await program.methods
        .updateWhitelist(secondTokenMint, { remove: {} })
        .accounts({
          superAdmin: superAdmin.publicKey,
          vaultConfig: vaultConfigPda,
        })
        .signers([superAdmin])
        .rpc();

      const config = await program.account.vaultConfig.fetch(vaultConfigPda);
      assert.equal(config.whitelistedMintCount, 1);
    });

    it("fails when non-admin updates whitelist", async () => {
      try {
        await program.methods
          .updateWhitelist(secondTokenMint, { add: {} })
          .accounts({
            superAdmin: user1.publicKey,
            vaultConfig: vaultConfigPda,
          })
          .signers([user1])
          .rpc();
        assert.fail("Should have thrown error");
      } catch (err) {
        expect(err.message).to.include("UnauthorizedSuperAdmin");
      }
    });

    it("transfers super admin", async () => {
      const newSuperAdmin = Keypair.generate();
      await airdrop(newSuperAdmin.publicKey);

      await program.methods
        .transferSuperAdmin(newSuperAdmin.publicKey)
        .accounts({
          superAdmin: superAdmin.publicKey,
          vaultConfig: vaultConfigPda,
        })
        .signers([superAdmin])
        .rpc();

      const config = await program.account.vaultConfig.fetch(vaultConfigPda);
      assert.equal(
        config.superAdmin.toBase58(),
        newSuperAdmin.publicKey.toBase58()
      );

      // Transfer back for subsequent tests
      await program.methods
        .transferSuperAdmin(superAdmin.publicKey)
        .accounts({
          superAdmin: newSuperAdmin.publicKey,
          vaultConfig: vaultConfigPda,
        })
        .signers([newSuperAdmin])
        .rpc();
    });
  });

  // ==================== VAULT INITIALIZATION TESTS ====================
  describe("Vault Initialization", () => {
    it("initializes vault for whitelisted token", async () => {
      [vaultPda] = findVaultPda(tokenMint);
      [vaultTokenAccountPda] = findVaultTokenAccountPda(vaultPda);

      const commissionBps = 1000; // 10%

      await program.methods
        .initializeVault(commissionBps)
        .accounts({
          admin: vaultAdmin.publicKey,
          vaultConfig: vaultConfigPda,
          tokenMint: tokenMint,
          vault: vaultPda,
          vaultTokenAccount: vaultTokenAccountPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([vaultAdmin])
        .rpc();

      const vault = await program.account.vault.fetch(vaultPda);
      assert.equal(vault.admin.toBase58(), vaultAdmin.publicKey.toBase58());
      assert.equal(vault.tokenMint.toBase58(), tokenMint.toBase58());
      assert.equal(vault.adminCommissionBps, commissionBps);
      assert.equal(vault.totalDeposits.toNumber(), 0);
      assert.isNull(vault.kaminoReserve);
    });

    it("fails to initialize vault for non-whitelisted token", async () => {
      const nonWhitelistedMint = await createTestMint(superAdmin);
      const [nonWhitelistedVaultPda] = findVaultPda(nonWhitelistedMint);
      const [nonWhitelistedVaultTokenPda] =
        findVaultTokenAccountPda(nonWhitelistedVaultPda);

      try {
        await program.methods
          .initializeVault(1000)
          .accounts({
            admin: vaultAdmin.publicKey,
            vaultConfig: vaultConfigPda,
            tokenMint: nonWhitelistedMint,
            vault: nonWhitelistedVaultPda,
            vaultTokenAccount: nonWhitelistedVaultTokenPda,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .signers([vaultAdmin])
          .rpc();
        assert.fail("Should have thrown error");
      } catch (err) {
        expect(err.message).to.include("MintNotWhitelisted");
      }
    });

    it("fails with commission too high", async () => {
      // Add a new mint for this test
      const newMint = await createTestMint(superAdmin);
      await program.methods
        .updateWhitelist(newMint, { add: {} })
        .accounts({
          superAdmin: superAdmin.publicKey,
          vaultConfig: vaultConfigPda,
        })
        .signers([superAdmin])
        .rpc();

      const [newVaultPda] = findVaultPda(newMint);
      const [newVaultTokenPda] = findVaultTokenAccountPda(newVaultPda);

      try {
        await program.methods
          .initializeVault(6000) // 60% - exceeds max 50%
          .accounts({
            admin: vaultAdmin.publicKey,
            vaultConfig: vaultConfigPda,
            tokenMint: newMint,
            vault: newVaultPda,
            vaultTokenAccount: newVaultTokenPda,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .signers([vaultAdmin])
          .rpc();
        assert.fail("Should have thrown error");
      } catch (err) {
        expect(err.message).to.include("CommissionTooHigh");
      }
    });
  });

  // ==================== DEPOSIT TESTS ====================
  describe("Deposits", () => {
    let user1TokenAccount: PublicKey;
    let user2TokenAccount: PublicKey;
    const depositAmount = 1_000_000; // 1 USDC (6 decimals)

    before(async () => {
      // Create token accounts for users
      user1TokenAccount = await createTokenAccount(
        tokenMint,
        user1.publicKey,
        user1
      );
      user2TokenAccount = await createTokenAccount(
        tokenMint,
        user2.publicKey,
        user2
      );

      // Mint tokens to users
      await mintTokens(tokenMint, user1TokenAccount, superAdmin, 10_000_000);
      await mintTokens(tokenMint, user2TokenAccount, superAdmin, 10_000_000);
    });

    it("user deposits tokens", async () => {
      const [userDepositPda] = findUserDepositPda(vaultPda, user1.publicKey);

      await program.methods
        .deposit(new BN(depositAmount))
        .accounts({
          user: user1.publicKey,
          vault: vaultPda,
          userDeposit: userDepositPda,
          userTokenAccount: user1TokenAccount,
          vaultTokenAccount: vaultTokenAccountPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([user1])
        .rpc();

      // Check user deposit account
      const userDeposit = await program.account.userDeposit.fetch(
        userDepositPda
      );
      assert.equal(userDeposit.owner.toBase58(), user1.publicKey.toBase58());
      assert.equal(userDeposit.depositedAmount.toNumber(), depositAmount);

      // Check vault state
      const vault = await program.account.vault.fetch(vaultPda);
      assert.equal(vault.totalDeposits.toNumber(), depositAmount);

      // Check token balances
      const vaultTokenAccount = await getAccount(
        provider.connection,
        vaultTokenAccountPda
      );
      assert.equal(Number(vaultTokenAccount.amount), depositAmount);
    });

    it("second user deposits tokens", async () => {
      const [userDepositPda] = findUserDepositPda(vaultPda, user2.publicKey);
      const secondDepositAmount = 2_000_000;

      await program.methods
        .deposit(new BN(secondDepositAmount))
        .accounts({
          user: user2.publicKey,
          vault: vaultPda,
          userDeposit: userDepositPda,
          userTokenAccount: user2TokenAccount,
          vaultTokenAccount: vaultTokenAccountPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([user2])
        .rpc();

      const vault = await program.account.vault.fetch(vaultPda);
      assert.equal(
        vault.totalDeposits.toNumber(),
        depositAmount + secondDepositAmount
      );
    });

    it("user makes additional deposit", async () => {
      const [userDepositPda] = findUserDepositPda(vaultPda, user1.publicKey);
      const additionalAmount = 500_000;

      const depositBefore = await program.account.userDeposit.fetch(
        userDepositPda
      );

      await program.methods
        .deposit(new BN(additionalAmount))
        .accounts({
          user: user1.publicKey,
          vault: vaultPda,
          userDeposit: userDepositPda,
          userTokenAccount: user1TokenAccount,
          vaultTokenAccount: vaultTokenAccountPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([user1])
        .rpc();

      const depositAfter = await program.account.userDeposit.fetch(
        userDepositPda
      );
      assert.equal(
        depositAfter.depositedAmount.toNumber(),
        depositBefore.depositedAmount.toNumber() + additionalAmount
      );
    });

    it("fails with zero deposit", async () => {
      const [userDepositPda] = findUserDepositPda(vaultPda, user1.publicKey);

      try {
        await program.methods
          .deposit(new BN(0))
          .accounts({
            user: user1.publicKey,
            vault: vaultPda,
            userDeposit: userDepositPda,
            userTokenAccount: user1TokenAccount,
            vaultTokenAccount: vaultTokenAccountPda,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .signers([user1])
          .rpc();
        assert.fail("Should have thrown error");
      } catch (err) {
        expect(err.message).to.include("ZeroDeposit");
      }
    });
  });

  // ==================== WITHDRAWAL TESTS ====================
  describe("Withdrawals", () => {
    let withdrawalTokenAccount: PublicKey;

    before(async () => {
      // Create a token account for withdrawal tests
      const ata = await getOrCreateAssociatedTokenAccount(
        provider.connection,
        user1,
        tokenMint,
        user1.publicKey
      );
      withdrawalTokenAccount = ata.address;
    });

    it("user withdraws partial amount", async () => {
      const [userDepositPda] = findUserDepositPda(vaultPda, user1.publicKey);

      const depositBefore = await program.account.userDeposit.fetch(
        userDepositPda
      );
      const balanceBefore = await getAccount(
        provider.connection,
        withdrawalTokenAccount
      );
      const withdrawAmount = 500_000;

      await program.methods
        .withdraw(new BN(withdrawAmount))
        .accounts({
          user: user1.publicKey,
          vault: vaultPda,
          userDeposit: userDepositPda,
          userTokenAccount: withdrawalTokenAccount,
          vaultTokenAccount: vaultTokenAccountPda,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([user1])
        .rpc();

      const depositAfter = await program.account.userDeposit.fetch(
        userDepositPda
      );
      assert.isBelow(
        depositAfter.depositedAmount.toNumber(),
        depositBefore.depositedAmount.toNumber()
      );

      const balanceAfter = await getAccount(
        provider.connection,
        withdrawalTokenAccount
      );
      assert.equal(
        Number(balanceAfter.amount) - Number(balanceBefore.amount),
        withdrawAmount
      );
    });

    it("fails with zero withdrawal", async () => {
      const [userDepositPda] = findUserDepositPda(vaultPda, user1.publicKey);

      try {
        await program.methods
          .withdraw(new BN(0))
          .accounts({
            user: user1.publicKey,
            vault: vaultPda,
            userDeposit: userDepositPda,
            userTokenAccount: withdrawalTokenAccount,
            vaultTokenAccount: vaultTokenAccountPda,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([user1])
          .rpc();
        assert.fail("Should have thrown error");
      } catch (err) {
        expect(err.message).to.include("ZeroWithdrawal");
      }
    });
  });

  // ==================== ADMIN MANAGEMENT TESTS ====================
  describe("Admin Management", () => {
    it("updates admin commission", async () => {
      const newCommission = 2000; // 20%

      await program.methods
        .updateAdminCommission(newCommission)
        .accounts({
          admin: vaultAdmin.publicKey,
          vault: vaultPda,
        })
        .signers([vaultAdmin])
        .rpc();

      const vault = await program.account.vault.fetch(vaultPda);
      assert.equal(vault.adminCommissionBps, newCommission);
    });

    it("fails when non-admin updates commission", async () => {
      try {
        await program.methods
          .updateAdminCommission(1500)
          .accounts({
            admin: user1.publicKey,
            vault: vaultPda,
          })
          .signers([user1])
          .rpc();
        assert.fail("Should have thrown error");
      } catch (err) {
        expect(err.message).to.include("UnauthorizedVaultAdmin");
      }
    });

    it("updates kamino reserve", async () => {
      const fakeReserve = Keypair.generate().publicKey;

      await program.methods
        .updateKaminoReserve(fakeReserve)
        .accounts({
          admin: vaultAdmin.publicKey,
          vault: vaultPda,
        })
        .signers([vaultAdmin])
        .rpc();

      const vault = await program.account.vault.fetch(vaultPda);
      assert.equal(vault.kaminoReserve.toBase58(), fakeReserve.toBase58());
    });

    it("clears kamino reserve", async () => {
      await program.methods
        .updateKaminoReserve(null)
        .accounts({
          admin: vaultAdmin.publicKey,
          vault: vaultPda,
        })
        .signers([vaultAdmin])
        .rpc();

      const vault = await program.account.vault.fetch(vaultPda);
      assert.isNull(vault.kaminoReserve);
    });

    it("transfers vault admin", async () => {
      const newAdmin = Keypair.generate();
      await airdrop(newAdmin.publicKey);

      await program.methods
        .transferVaultAdmin(newAdmin.publicKey)
        .accounts({
          admin: vaultAdmin.publicKey,
          vault: vaultPda,
        })
        .signers([vaultAdmin])
        .rpc();

      const vault = await program.account.vault.fetch(vaultPda);
      assert.equal(vault.admin.toBase58(), newAdmin.publicKey.toBase58());

      // Transfer back for subsequent tests
      await program.methods
        .transferVaultAdmin(vaultAdmin.publicKey)
        .accounts({
          admin: newAdmin.publicKey,
          vault: vaultPda,
        })
        .signers([newAdmin])
        .rpc();
    });
  });

  // ==================== HARVEST YIELD TESTS ====================
  describe("Harvest Yield", () => {
    it("anyone can call harvest yield", async () => {
      // Harvest is permissionless - even a random user can call it
      await program.methods
        .harvestYield()
        .accounts({
          caller: user1.publicKey,
          vault: vaultPda,
          vaultTokenAccount: vaultTokenAccountPda,
          kaminoCollateralAccount: null,
          kaminoReserve: null,
        })
        .signers([user1])
        .rpc();

      // Just verify it doesn't throw - actual yield calculation
      // requires Kamino integration
    });
  });

  // ==================== CLAIM COMMISSION TESTS ====================
  describe("Claim Commission", () => {
    it("fails when no commission to claim", async () => {
      const adminTokenAccount = await createTokenAccount(
        tokenMint,
        vaultAdmin.publicKey,
        vaultAdmin
      );

      try {
        await program.methods
          .claimAdminCommission()
          .accounts({
            admin: vaultAdmin.publicKey,
            vault: vaultPda,
            vaultTokenAccount: vaultTokenAccountPda,
            adminTokenAccount: adminTokenAccount,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([vaultAdmin])
          .rpc();
        assert.fail("Should have thrown error");
      } catch (err) {
        expect(err.message).to.include("NoCommissionToClaim");
      }
    });
  });

  // ==================== INTEGRATION TEST ====================
  describe("Full Integration Flow", () => {
    let integrationMint: PublicKey;
    let integrationVaultPda: PublicKey;
    let integrationVaultTokenPda: PublicKey;
    let integrationUser: Keypair;
    let integrationUserTokenAccount: PublicKey;

    before(async () => {
      // Setup fresh state for integration test
      integrationUser = Keypair.generate();
      await airdrop(integrationUser.publicKey);

      integrationMint = await createTestMint(superAdmin);

      // Whitelist the mint
      await program.methods
        .updateWhitelist(integrationMint, { add: {} })
        .accounts({
          superAdmin: superAdmin.publicKey,
          vaultConfig: vaultConfigPda,
        })
        .signers([superAdmin])
        .rpc();

      [integrationVaultPda] = findVaultPda(integrationMint);
      [integrationVaultTokenPda] =
        findVaultTokenAccountPda(integrationVaultPda);

      // Initialize vault
      await program.methods
        .initializeVault(1000) // 10% commission
        .accounts({
          admin: vaultAdmin.publicKey,
          vaultConfig: vaultConfigPda,
          tokenMint: integrationMint,
          vault: integrationVaultPda,
          vaultTokenAccount: integrationVaultTokenPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([vaultAdmin])
        .rpc();

      // Setup user token account
      integrationUserTokenAccount = await createTokenAccount(
        integrationMint,
        integrationUser.publicKey,
        integrationUser
      );
      await mintTokens(
        integrationMint,
        integrationUserTokenAccount,
        superAdmin,
        10_000_000
      );
    });

    it("completes full deposit -> withdraw cycle", async () => {
      const [userDepositPda] = findUserDepositPda(
        integrationVaultPda,
        integrationUser.publicKey
      );
      const depositAmount = 5_000_000;

      // 1. Deposit
      await program.methods
        .deposit(new BN(depositAmount))
        .accounts({
          user: integrationUser.publicKey,
          vault: integrationVaultPda,
          userDeposit: userDepositPda,
          userTokenAccount: integrationUserTokenAccount,
          vaultTokenAccount: integrationVaultTokenPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([integrationUser])
        .rpc();

      // Verify deposit
      let vault = await program.account.vault.fetch(integrationVaultPda);
      assert.equal(vault.totalDeposits.toNumber(), depositAmount);

      // 2. Partial withdraw
      const withdrawAmount = 2_000_000;
      await program.methods
        .withdraw(new BN(withdrawAmount))
        .accounts({
          user: integrationUser.publicKey,
          vault: integrationVaultPda,
          userDeposit: userDepositPda,
          userTokenAccount: integrationUserTokenAccount,
          vaultTokenAccount: integrationVaultTokenPda,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([integrationUser])
        .rpc();

      // Verify state after withdrawal
      const userDeposit = await program.account.userDeposit.fetch(
        userDepositPda
      );
      assert.equal(
        userDeposit.depositedAmount.toNumber(),
        depositAmount - withdrawAmount
      );

      // 3. Full withdraw remaining
      await program.methods
        .withdraw(new BN(depositAmount - withdrawAmount))
        .accounts({
          user: integrationUser.publicKey,
          vault: integrationVaultPda,
          userDeposit: userDepositPda,
          userTokenAccount: integrationUserTokenAccount,
          vaultTokenAccount: integrationVaultTokenPda,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([integrationUser])
        .rpc();

      // Verify final state
      const finalDeposit = await program.account.userDeposit.fetch(
        userDepositPda
      );
      assert.equal(finalDeposit.depositedAmount.toNumber(), 0);
    });
  });
});
