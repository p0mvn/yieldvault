"use client";

import { useState, useEffect, useCallback } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import VaultSelector from "@/components/VaultSelector";
import DepositForm from "@/components/DepositForm";
import WithdrawForm from "@/components/WithdrawForm";
import {
  VaultAccount,
  UserDepositAccount,
  fetchUserDeposit,
  getConnection,
  calculateUserYield,
  formatTokenAmount,
} from "@/lib/program";
import { BN } from "@coral-xyz/anchor";

interface VaultWithPubkey {
  pubkey: PublicKey;
  account: VaultAccount;
}

export default function Home() {
  const { publicKey } = useWallet();
  const [selectedVault, setSelectedVault] = useState<VaultWithPubkey | null>(
    null
  );
  const [userDeposit, setUserDeposit] = useState<UserDepositAccount | null>(
    null
  );
  const [loadingDeposit, setLoadingDeposit] = useState(false);

  const loadUserDeposit = useCallback(async () => {
    if (!publicKey || !selectedVault) {
      setUserDeposit(null);
      return;
    }

    try {
      setLoadingDeposit(true);
      const connection = getConnection();
      const deposit = await fetchUserDeposit(
        connection,
        selectedVault.pubkey,
        publicKey
      );
      setUserDeposit(deposit);
    } catch (err) {
      console.error("Failed to fetch user deposit:", err);
      setUserDeposit(null);
    } finally {
      setLoadingDeposit(false);
    }
  }, [publicKey, selectedVault]);

  useEffect(() => {
    loadUserDeposit();
  }, [loadUserDeposit]);

  const pendingYield =
    userDeposit && selectedVault
      ? calculateUserYield(userDeposit, selectedVault.account)
      : new BN(0);

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      {/* Hero */}
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold mb-4">
          Earn Yield on Your{" "}
          <span className="text-vault-accent">Deposits</span>
        </h1>
        <p className="text-vault-muted text-lg max-w-2xl mx-auto">
          Deposit tokens into YieldVault. Admins deploy your funds to Kamino
          Lending to generate yield.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Left Column - Vault Selection & Stats */}
        <div className="space-y-6">
          <VaultSelector
            selectedVault={selectedVault}
            onSelectVault={setSelectedVault}
          />

          {/* User Position */}
          {publicKey && selectedVault && (
            <div className="bg-vault-card border border-vault-border rounded-xl p-6">
              <h3 className="text-vault-muted text-sm mb-4">Your Position</h3>

              {loadingDeposit ? (
                <div className="animate-pulse space-y-3">
                  <div className="h-8 bg-vault-border rounded w-32" />
                  <div className="h-4 bg-vault-border rounded w-24" />
                </div>
              ) : userDeposit && !userDeposit.depositedAmount.isZero() ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-3xl font-bold">
                      {formatTokenAmount(userDeposit.depositedAmount)}
                    </p>
                    <p className="text-vault-muted text-sm">Deposited</p>
                  </div>

                  <div className="border-t border-vault-border pt-4">
                    <div className="flex justify-between items-center">
                      <span className="text-vault-muted">Pending Yield</span>
                      <span className="text-vault-accent font-semibold">
                        +{formatTokenAmount(pendingYield)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center mt-2">
                      <span className="text-vault-muted">Total Claimable</span>
                      <span className="font-semibold">
                        {formatTokenAmount(
                          userDeposit.depositedAmount.add(pendingYield)
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-vault-muted">
                  No deposit yet. Deposit tokens to start earning yield.
                </p>
              )}
            </div>
          )}

          {/* Vault Stats */}
          {selectedVault && (
            <div className="bg-vault-card border border-vault-border rounded-xl p-6">
              <h3 className="text-vault-muted text-sm mb-4">Vault Statistics</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-2xl font-bold">
                    {formatTokenAmount(selectedVault.account.totalDeposits)}
                  </p>
                  <p className="text-vault-muted text-sm">Total Deposits</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">
                    {(selectedVault.account.adminCommissionBps / 100).toFixed(1)}
                    %
                  </p>
                  <p className="text-vault-muted text-sm">Admin Fee</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">
                    {formatTokenAmount(selectedVault.account.deployedToKamino)}
                  </p>
                  <p className="text-vault-muted text-sm">Deployed to Kamino</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-vault-accent">
                    {selectedVault.account.kaminoReserve ? "Active" : "Idle"}
                  </p>
                  <p className="text-vault-muted text-sm">Kamino Status</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column - Actions */}
        <div className="space-y-6">
          {/* Deposit Card */}
          <div className="bg-vault-card border border-vault-border rounded-xl p-6">
            <h3 className="font-semibold mb-4">Deposit</h3>
            {selectedVault ? (
              <DepositForm vault={selectedVault} onSuccess={loadUserDeposit} />
            ) : (
              <p className="text-vault-muted text-center py-8">
                Select a vault to deposit
              </p>
            )}
          </div>

          {/* Withdraw Card */}
          <div className="bg-vault-card border border-vault-border rounded-xl p-6">
            <h3 className="font-semibold mb-4">Withdraw</h3>
            {selectedVault ? (
              <WithdrawForm
                vault={selectedVault}
                userDeposit={userDeposit}
                onSuccess={loadUserDeposit}
              />
            ) : (
              <p className="text-vault-muted text-center py-8">
                Select a vault to withdraw
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}


