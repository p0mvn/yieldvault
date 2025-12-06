use anchor_lang::prelude::*;

declare_id!("AbMAoZDvw2ZyPtikENJz3uLvZP1rxVxWHWp4x7N4UoHa");

#[program]
pub mod yieldvault {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        msg!("Greetings from: {:?}", ctx.program_id);
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize {}
