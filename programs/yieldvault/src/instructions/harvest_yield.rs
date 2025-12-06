use anchor_lang::prelude::*;
use anchor_spl::token::TokenAccount;

use crate::constants::{VAULT_SEED, VAULT_TOKEN_ACCOUNT_SEED};
use crate::state::Vault;

/// Harvest yield updates the vault's yield index based on earnings from Kamino.
/// This can be called by anyone (permissionless) to update the yield state.
/// 
/// The yield is calculated as: current_position_value - deployed_principal
/// where current_position_value is determined by the collateral tokens held
/// and their exchange rate with the underlying liquidity.
#[derive(Accounts)]
pub struct HarvestYield<'info> {
    /// Anyone can call harvest
    pub caller: Signer<'info>,
    
    #[account(
        mut,
        seeds = [VAULT_SEED, vault.token_mint.as_ref()],
        bump = vault.bump,
    )]
    pub vault: Account<'info, Vault>,
    
    /// Vault's token account to check idle balance
    #[account(
        seeds = [VAULT_TOKEN_ACCOUNT_SEED, vault.key().as_ref()],
        bump,
        constraint = vault_token_account.key() == vault.vault_token_account,
    )]
    pub vault_token_account: Account<'info, TokenAccount>,
    
    /// Kamino collateral token account (optional - only if funds are deployed)
    /// The balance of cTokens indicates our position in Kamino
    pub kamino_collateral_account: Option<Account<'info, TokenAccount>>,
    
    /// CHECK: Kamino reserve account to read exchange rate
    /// Optional - only needed if funds are deployed to Kamino
    pub kamino_reserve: Option<UncheckedAccount<'info>>,
}

pub fn harvest_yield_handler(ctx: Context<HarvestYield>) -> Result<()> {
    let vault = &mut ctx.accounts.vault;
    
    // If no funds deployed, nothing to harvest
    if vault.deployed_to_kamino == 0 {
        msg!("No funds deployed to Kamino, nothing to harvest");
        return Ok(());
    }
    
    // Calculate current position value from Kamino
    // In production, this would read the reserve's exchange rate and multiply by collateral balance
    // For now, we'll use a simplified approach where the caller provides the current value
    // via an oracle or by reading the reserve state
    
    let current_position_value = calculate_kamino_position_value(
        &ctx.accounts.kamino_collateral_account,
        &ctx.accounts.kamino_reserve,
        vault.deployed_to_kamino,
    )?;
    
    // Calculate gross yield
    let gross_yield = current_position_value.saturating_sub(vault.deployed_to_kamino);
    
    if gross_yield == 0 {
        msg!("No yield to harvest");
        return Ok(());
    }
    
    // Update yield index and accrue admin commission
    let admin_commission = vault.harvest_yield(gross_yield);
    
    // Update deployed amount to current value (yield is now part of principal)
    vault.deployed_to_kamino = current_position_value;
    
    msg!(
        "Harvested {} yield. Admin commission: {}. New yield index: {}",
        gross_yield,
        admin_commission,
        vault.yield_index
    );
    
    Ok(())
}

/// Calculate the current value of our Kamino position
/// 
/// In a full implementation, this would:
/// 1. Read the collateral token balance
/// 2. Read the reserve's exchange rate (liquidity per collateral)
/// 3. Calculate: collateral_balance * exchange_rate
/// 
/// For simplicity, this returns the deployed amount plus a simulated yield
/// In production, you'd parse the Kamino reserve account data to get the exchange rate
fn calculate_kamino_position_value(
    collateral_account: &Option<Account<TokenAccount>>,
    _kamino_reserve: &Option<UncheckedAccount>,
    deployed_principal: u64,
) -> Result<u64> {
    // If no collateral account provided, assume no change
    if collateral_account.is_none() {
        return Ok(deployed_principal);
    }
    
    // In production:
    // 1. Parse reserve account data to get exchange rate
    // 2. let collateral_balance = collateral_account.as_ref().unwrap().amount;
    // 3. let exchange_rate = parse_reserve_exchange_rate(kamino_reserve);
    // 4. return collateral_balance * exchange_rate / SCALE;
    
    // For now, return principal (yield must be calculated off-chain and passed via separate instruction)
    // A proper implementation would integrate with Kamino's reserve state parsing
    Ok(deployed_principal)
}

