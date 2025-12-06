use anchor_lang::prelude::*;

use crate::constants::VAULT_SEED;
use crate::state::Vault;
use crate::errors::YieldVaultError;

#[derive(Accounts)]
pub struct UpdateKaminoReserve<'info> {
    #[account(
        constraint = admin.key() == vault.admin @ YieldVaultError::UnauthorizedVaultAdmin
    )]
    pub admin: Signer<'info>,
    
    #[account(
        mut,
        seeds = [VAULT_SEED, vault.token_mint.as_ref()],
        bump = vault.bump,
    )]
    pub vault: Account<'info, Vault>,
}

pub fn update_kamino_reserve_handler(ctx: Context<UpdateKaminoReserve>, new_kamino_reserve: Option<Pubkey>) -> Result<()> {
    let vault = &mut ctx.accounts.vault;
    
    // Can only change reserve if no funds are currently deployed
    require!(
        vault.deployed_to_kamino == 0,
        YieldVaultError::InsufficientDeployedFunds
    );
    
    let old_reserve = vault.kamino_reserve;
    vault.kamino_reserve = new_kamino_reserve;
    
    // Clear collateral account when changing reserve
    if new_kamino_reserve != old_reserve {
        vault.kamino_collateral_account = None;
    }
    
    msg!(
        "Updated Kamino reserve from {:?} to {:?}",
        old_reserve,
        new_kamino_reserve
    );
    
    Ok(())
}

/// Additional admin instruction to update commission rate
#[derive(Accounts)]
pub struct UpdateAdminCommission<'info> {
    #[account(
        constraint = admin.key() == vault.admin @ YieldVaultError::UnauthorizedVaultAdmin
    )]
    pub admin: Signer<'info>,
    
    #[account(
        mut,
        seeds = [VAULT_SEED, vault.token_mint.as_ref()],
        bump = vault.bump,
    )]
    pub vault: Account<'info, Vault>,
}

pub fn update_admin_commission_handler(
    ctx: Context<UpdateAdminCommission>,
    new_commission_bps: u16,
) -> Result<()> {
    require!(
        new_commission_bps <= crate::constants::MAX_ADMIN_COMMISSION_BPS,
        YieldVaultError::CommissionTooHigh
    );
    
    let vault = &mut ctx.accounts.vault;
    let old_commission = vault.admin_commission_bps;
    vault.admin_commission_bps = new_commission_bps;
    
    msg!(
        "Updated admin commission from {}bps to {}bps",
        old_commission,
        new_commission_bps
    );
    
    Ok(())
}

/// Admin instruction to transfer vault admin role
#[derive(Accounts)]
pub struct TransferVaultAdmin<'info> {
    #[account(
        constraint = admin.key() == vault.admin @ YieldVaultError::UnauthorizedVaultAdmin
    )]
    pub admin: Signer<'info>,
    
    #[account(
        mut,
        seeds = [VAULT_SEED, vault.token_mint.as_ref()],
        bump = vault.bump,
    )]
    pub vault: Account<'info, Vault>,
}

pub fn transfer_vault_admin_handler(
    ctx: Context<TransferVaultAdmin>,
    new_admin: Pubkey,
) -> Result<()> {
    let vault = &mut ctx.accounts.vault;
    let old_admin = vault.admin;
    vault.admin = new_admin;
    
    msg!(
        "Transferred vault admin from {} to {}",
        old_admin,
        new_admin
    );
    
    Ok(())
}

/// Super admin instruction to transfer super admin role
#[derive(Accounts)]
pub struct TransferSuperAdmin<'info> {
    #[account(
        constraint = super_admin.key() == vault_config.super_admin @ YieldVaultError::UnauthorizedSuperAdmin
    )]
    pub super_admin: Signer<'info>,
    
    #[account(
        mut,
        seeds = [crate::constants::VAULT_CONFIG_SEED],
        bump = vault_config.bump,
    )]
    pub vault_config: Account<'info, crate::state::VaultConfig>,
}

pub fn transfer_super_admin_handler(
    ctx: Context<TransferSuperAdmin>,
    new_super_admin: Pubkey,
) -> Result<()> {
    let config = &mut ctx.accounts.vault_config;
    let old_admin = config.super_admin;
    config.super_admin = new_super_admin;
    
    msg!(
        "Transferred super admin from {} to {}",
        old_admin,
        new_super_admin
    );
    
    Ok(())
}

