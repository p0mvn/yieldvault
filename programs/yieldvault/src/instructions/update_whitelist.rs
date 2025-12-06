use anchor_lang::prelude::*;

use crate::constants::VAULT_CONFIG_SEED;
use crate::state::VaultConfig;
use crate::errors::YieldVaultError;

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub enum WhitelistAction {
    Add,
    Remove,
}

#[derive(Accounts)]
pub struct UpdateWhitelist<'info> {
    #[account(
        constraint = super_admin.key() == vault_config.super_admin @ YieldVaultError::UnauthorizedSuperAdmin
    )]
    pub super_admin: Signer<'info>,
    
    #[account(
        mut,
        seeds = [VAULT_CONFIG_SEED],
        bump = vault_config.bump,
    )]
    pub vault_config: Account<'info, VaultConfig>,
}

pub fn update_whitelist_handler(ctx: Context<UpdateWhitelist>, mint: Pubkey, action: WhitelistAction) -> Result<()> {
    let vault_config = &mut ctx.accounts.vault_config;
    
    match action {
        WhitelistAction::Add => {
            vault_config.add_mint(mint)?;
            msg!("Added mint {} to whitelist", mint);
        }
        WhitelistAction::Remove => {
            vault_config.remove_mint(mint)?;
            msg!("Removed mint {} from whitelist", mint);
        }
    }
    
    Ok(())
}

