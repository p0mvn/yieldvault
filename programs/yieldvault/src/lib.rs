use anchor_lang::prelude::*;

pub mod constants;
pub mod errors;
pub mod instructions;
pub mod kamino_cpi;
pub mod state;

use instructions::*;

declare_id!("AbMAoZDvw2ZyPtikENJz3uLvZP1rxVxWHWp4x7N4UoHa");

#[program]
pub mod yieldvault {
    use super::*;

    // ==================== Config Instructions ====================
    
    /// Initialize the global vault configuration
    /// Can only be called once to set up the protocol
    pub fn initialize_config(
        ctx: Context<InitializeConfig>,
        initial_mints: Vec<Pubkey>,
    ) -> Result<()> {
        instructions::initialize_config_handler(ctx, initial_mints)
    }

    /// Update the token whitelist (add or remove mints)
    /// Only callable by super admin
    pub fn update_whitelist(
        ctx: Context<UpdateWhitelist>,
        mint: Pubkey,
        action: WhitelistAction,
    ) -> Result<()> {
        instructions::update_whitelist_handler(ctx, mint, action)
    }

    /// Transfer super admin role to a new address
    pub fn transfer_super_admin(
        ctx: Context<TransferSuperAdmin>,
        new_super_admin: Pubkey,
    ) -> Result<()> {
        instructions::transfer_super_admin_handler(ctx, new_super_admin)
    }

    // ==================== Vault Instructions ====================
    
    /// Initialize a new vault for a whitelisted token
    pub fn initialize_vault(
        ctx: Context<InitializeVault>,
        admin_commission_bps: u16,
    ) -> Result<()> {
        instructions::initialize_vault_handler(ctx, admin_commission_bps)
    }

    /// Transfer vault admin role to a new address
    pub fn transfer_vault_admin(
        ctx: Context<TransferVaultAdmin>,
        new_admin: Pubkey,
    ) -> Result<()> {
        instructions::transfer_vault_admin_handler(ctx, new_admin)
    }

    /// Update the admin commission rate
    pub fn update_admin_commission(
        ctx: Context<UpdateAdminCommission>,
        new_commission_bps: u16,
    ) -> Result<()> {
        instructions::update_admin_commission_handler(ctx, new_commission_bps)
    }

    /// Update the Kamino reserve for this vault
    /// Can only be changed when no funds are deployed
    pub fn update_kamino_reserve(
        ctx: Context<UpdateKaminoReserve>,
        new_kamino_reserve: Option<Pubkey>,
    ) -> Result<()> {
        instructions::update_kamino_reserve_handler(ctx, new_kamino_reserve)
    }

    // ==================== User Instructions ====================
    
    /// Deposit tokens into the vault
    pub fn deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
        instructions::deposit_handler(ctx, amount)
    }

    /// Withdraw tokens from the vault (including accrued yield)
    pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
        instructions::withdraw_handler(ctx, amount)
    }

    // ==================== Kamino Integration ====================
    
    /// Deploy idle funds to Kamino lending
    /// Only callable by vault admin
    pub fn deploy_to_kamino(ctx: Context<DeployToKamino>, amount: u64) -> Result<()> {
        instructions::deploy_to_kamino_handler(ctx, amount)
    }

    /// Withdraw funds from Kamino lending
    /// Only callable by vault admin
    pub fn withdraw_from_kamino(
        ctx: Context<WithdrawFromKamino>,
        collateral_amount: u64,
    ) -> Result<()> {
        instructions::withdraw_from_kamino_handler(ctx, collateral_amount)
    }

    // ==================== Yield Management ====================
    
    /// Harvest yield from Kamino and update yield index
    /// Permissionless - can be called by anyone
    pub fn harvest_yield(ctx: Context<HarvestYield>) -> Result<()> {
        instructions::harvest_yield_handler(ctx)
    }

    /// Claim accumulated admin commission
    /// Only callable by vault admin
    pub fn claim_admin_commission(ctx: Context<ClaimAdminCommission>) -> Result<()> {
        instructions::claim_admin_commission_handler(ctx)
    }
}
