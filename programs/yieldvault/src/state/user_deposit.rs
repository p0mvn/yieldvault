use anchor_lang::prelude::*;

/// Tracks a user's deposit in a specific vault
#[account]
#[derive(InitSpace)]
pub struct UserDeposit {
    /// The user who owns this deposit
    pub owner: Pubkey,
    
    /// The vault this deposit belongs to
    pub vault: Pubkey,
    
    /// The amount of tokens deposited (principal)
    pub deposited_amount: u64,
    
    /// The yield index at the time of last deposit/withdrawal
    /// Used to calculate accrued yield
    pub yield_index_at_deposit: u128,
    
    /// Bump seed for PDA derivation
    pub bump: u8,
}

impl UserDeposit {
    /// Calculate the user's total claimable amount (principal + yield)
    pub fn calculate_total_claimable(&self, current_yield_index: u128, scale: u128) -> u64 {
        let yield_amount = self.calculate_yield(current_yield_index, scale);
        self.deposited_amount.saturating_add(yield_amount)
    }
    
    /// Calculate accrued yield based on yield index difference
    pub fn calculate_yield(&self, current_yield_index: u128, scale: u128) -> u64 {
        if current_yield_index <= self.yield_index_at_deposit {
            return 0;
        }
        
        let index_diff = current_yield_index.saturating_sub(self.yield_index_at_deposit);
        
        let yield_amount = (self.deposited_amount as u128)
            .saturating_mul(index_diff)
            .checked_div(scale)
            .unwrap_or(0);
        
        yield_amount as u64
    }
    
    /// Update deposit state after a new deposit
    /// Realizes any pending yield by adding it to the deposit amount
    pub fn add_deposit(&mut self, amount: u64, current_yield_index: u128, scale: u128) {
        // First, realize any pending yield
        let pending_yield = self.calculate_yield(current_yield_index, scale);
        
        // Add new deposit + realized yield to deposited amount
        self.deposited_amount = self.deposited_amount
            .saturating_add(amount)
            .saturating_add(pending_yield);
        
        // Update yield index to current
        self.yield_index_at_deposit = current_yield_index;
    }
    
    /// Process a withdrawal, returns the actual amount to transfer
    pub fn withdraw(&mut self, requested_amount: u64, current_yield_index: u128, scale: u128) -> u64 {
        let total_claimable = self.calculate_total_claimable(current_yield_index, scale);
        
        // Cap withdrawal at total claimable
        let withdraw_amount = requested_amount.min(total_claimable);
        
        // Update state
        if withdraw_amount >= total_claimable {
            // Full withdrawal
            self.deposited_amount = 0;
        } else {
            // Partial withdrawal - realize yield first, then subtract
            let pending_yield = self.calculate_yield(current_yield_index, scale);
            self.deposited_amount = self.deposited_amount
                .saturating_add(pending_yield)
                .saturating_sub(withdraw_amount);
        }
        
        self.yield_index_at_deposit = current_yield_index;
        
        withdraw_amount
    }
}


