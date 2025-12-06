use anchor_lang::prelude::*;

use crate::constants::YIELD_INDEX_SCALE;

/// A vault for a specific token mint that holds user deposits
/// and can deploy liquidity to Kamino lending
#[account]
#[derive(InitSpace)]
pub struct Vault {
    /// The admin who can deploy funds to Kamino and update settings
    pub admin: Pubkey,
    
    /// The token mint this vault accepts (e.g., USDC)
    pub token_mint: Pubkey,
    
    /// The vault's token account that holds idle (non-deployed) funds
    pub vault_token_account: Pubkey,
    
    /// Total deposits from all users (principal only, not including yield)
    pub total_deposits: u64,
    
    /// Yield index for pro-rata yield distribution (scaled by 1e18)
    /// Starts at 1e18, increases as yield is harvested
    pub yield_index: u128,
    
    /// Admin commission in basis points (e.g., 1000 = 10%)
    pub admin_commission_bps: u16,
    
    /// Accumulated admin commission waiting to be claimed
    pub pending_admin_commission: u64,
    
    /// The Kamino reserve this vault deploys to (None if not set)
    pub kamino_reserve: Option<Pubkey>,
    
    /// Amount of tokens currently deployed to Kamino
    pub deployed_to_kamino: u64,
    
    /// Kamino collateral token account (cTokens received when depositing)
    pub kamino_collateral_account: Option<Pubkey>,
    
    /// Bump seed for PDA derivation
    pub bump: u8,
}

impl Vault {
    /// Calculate the total assets owned by the vault (idle + deployed)
    pub fn total_assets(&self) -> u64 {
        // Note: deployed_to_kamino tracks principal deployed, not current value
        // Actual value should be read from Kamino position during harvest
        self.get_idle_balance()
            .saturating_add(self.deployed_to_kamino)
    }
    
    /// Get the idle balance (not deployed to Kamino)
    /// This should be called with the actual token account balance
    pub fn get_idle_balance(&self) -> u64 {
        // This is a placeholder - actual balance comes from token account
        0
    }
    
    /// Calculate user's share of yield based on yield index difference
    pub fn calculate_user_yield(&self, deposited_amount: u64, user_yield_index: u128) -> u64 {
        if self.yield_index <= user_yield_index {
            return 0;
        }
        
        let index_diff = self.yield_index.saturating_sub(user_yield_index);
        
        // user_yield = deposited_amount * index_diff / SCALE
        let yield_amount = (deposited_amount as u128)
            .saturating_mul(index_diff)
            .checked_div(YIELD_INDEX_SCALE)
            .unwrap_or(0);
        
        yield_amount as u64
    }
    
    /// Update yield index when harvesting yield from Kamino
    /// Returns the admin commission amount
    pub fn harvest_yield(&mut self, gross_yield: u64) -> u64 {
        if gross_yield == 0 || self.total_deposits == 0 {
            return 0;
        }
        
        // Calculate admin commission
        let admin_commission = (gross_yield as u128)
            .saturating_mul(self.admin_commission_bps as u128)
            .checked_div(10000)
            .unwrap_or(0) as u64;
        
        let net_yield = gross_yield.saturating_sub(admin_commission);
        
        // Update yield index: new_index = old_index + (net_yield * SCALE / total_deposits)
        let index_increase = (net_yield as u128)
            .saturating_mul(YIELD_INDEX_SCALE)
            .checked_div(self.total_deposits as u128)
            .unwrap_or(0);
        
        self.yield_index = self.yield_index.saturating_add(index_increase);
        self.pending_admin_commission = self.pending_admin_commission.saturating_add(admin_commission);
        
        admin_commission
    }
}


