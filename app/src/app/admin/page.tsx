"use client";

import { useState, useEffect, useCallback } from "react";
import { PublicKey } from "@solana/web3.js";
import VaultSelector from "@/components/VaultSelector";
import AdminPanel from "@/components/AdminPanel";
import SetupProtocol from "@/components/SetupProtocol";
import CreateVault from "@/components/CreateVault";
import { VaultAccount, fetchAllVaults, getConnection } from "@/lib/program";

interface VaultWithPubkey {
  pubkey: PublicKey;
  account: VaultAccount;
}

type Tab = "setup" | "manage";

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<Tab>("setup");
  const [selectedVault, setSelectedVault] = useState<VaultWithPubkey | null>(
    null
  );
  const [refreshKey, setRefreshKey] = useState(0);

  const refreshVault = useCallback(async () => {
    if (!selectedVault) return;

    try {
      const connection = getConnection();
      const vaults = await fetchAllVaults(connection);
      const updated = vaults.find((v) =>
        v.pubkey.equals(selectedVault.pubkey)
      );
      if (updated) {
        setSelectedVault(updated);
      }
    } catch (err) {
      console.error("Failed to refresh vault:", err);
    }
  }, [selectedVault]);

  const handleRefresh = () => {
    refreshVault();
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-4">
          Vault <span className="text-vault-accent">Administration</span>
        </h1>
        <p className="text-vault-muted text-lg">
          Initialize the protocol, create vaults, and manage settings.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-8 border-b border-vault-border pb-4">
        <button
          onClick={() => setActiveTab("setup")}
          className={`px-6 py-2 rounded-lg font-medium transition-colors ${
            activeTab === "setup"
              ? "bg-vault-accent text-vault-bg"
              : "bg-vault-card text-vault-muted hover:text-vault-text"
          }`}
        >
          Setup & Create
        </button>
        <button
          onClick={() => setActiveTab("manage")}
          className={`px-6 py-2 rounded-lg font-medium transition-colors ${
            activeTab === "manage"
              ? "bg-vault-accent text-vault-bg"
              : "bg-vault-card text-vault-muted hover:text-vault-text"
          }`}
        >
          Manage Vaults
        </button>
      </div>

      {/* Setup & Create Tab */}
      {activeTab === "setup" && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Left Column - Protocol Setup */}
          <div className="space-y-6">
            <h2 className="text-xl font-semibold">Protocol Configuration</h2>
            <SetupProtocol onConfigChange={handleRefresh} />
          </div>

          {/* Right Column - Create Vault */}
          <div className="space-y-6">
            <h2 className="text-xl font-semibold">Create Vault</h2>
            <CreateVault onVaultCreated={handleRefresh} />
          </div>
        </div>
      )}

      {/* Manage Vaults Tab */}
      {activeTab === "manage" && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Left Column - Vault Selection */}
          <div className="space-y-6">
            <VaultSelector
              key={refreshKey}
              selectedVault={selectedVault}
              onSelectVault={setSelectedVault}
            />

            {/* Vault Info */}
            {selectedVault && (
              <div className="bg-vault-card border border-vault-border rounded-xl p-6">
                <h3 className="text-vault-muted text-sm mb-4">Vault Details</h3>
                <div className="space-y-3">
                  <div>
                    <p className="text-vault-muted text-xs">Vault Address</p>
                    <p className="font-mono text-sm break-all">
                      {selectedVault.pubkey.toBase58()}
                    </p>
                  </div>
                  <div>
                    <p className="text-vault-muted text-xs">Token Mint</p>
                    <p className="font-mono text-sm break-all">
                      {selectedVault.account.tokenMint.toBase58()}
                    </p>
                  </div>
                  <div>
                    <p className="text-vault-muted text-xs">Admin</p>
                    <p className="font-mono text-sm break-all">
                      {selectedVault.account.admin.toBase58()}
                    </p>
                  </div>
                  {selectedVault.account.kaminoReserve && (
                    <div>
                      <p className="text-vault-muted text-xs">Kamino Reserve</p>
                      <p className="font-mono text-sm break-all">
                        {selectedVault.account.kaminoReserve.toBase58()}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Admin Controls */}
          <div>
            {selectedVault ? (
              <AdminPanel vault={selectedVault} onSuccess={handleRefresh} />
            ) : (
              <div className="bg-vault-card border border-vault-border rounded-xl p-6 h-64 flex items-center justify-center">
                <p className="text-vault-muted text-center">
                  Select a vault to manage
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
