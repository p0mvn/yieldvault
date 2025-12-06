use anchor_lang::prelude::*;

use crate::constants::{VAULT_CONFIG_SEED, MAX_WHITELISTED_MINTS};
use crate::state::VaultConfig;

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(mut)]
    pub super_admin: Signer<'info>,
    
    #[account(
        init,
        payer = super_admin,
        space = 8 + VaultConfig::INIT_SPACE,
        seeds = [VAULT_CONFIG_SEED],
        bump,
    )]
    pub vault_config: Account<'info, VaultConfig>,
    
    pub system_program: Program<'info, System>,
}

pub fn initialize_config_handler(ctx: Context<InitializeConfig>, initial_mints: Vec<Pubkey>) -> Result<()> {
    require!(
        initial_mints.len() <= MAX_WHITELISTED_MINTS,
        crate::errors::YieldVaultError::WhitelistFull
    );
    
    let vault_config = &mut ctx.accounts.vault_config;
    
    vault_config.super_admin = ctx.accounts.super_admin.key();
    vault_config.whitelisted_mint_count = initial_mints.len() as u8;
    vault_config.whitelisted_mints = initial_mints;
    vault_config.bump = ctx.bumps.vault_config;
    
    msg!("Initialized vault config with {} whitelisted mints", vault_config.whitelisted_mint_count);
    
    Ok(())
}

