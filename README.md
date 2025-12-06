# YieldVault

A Solana smart contract that allows users to deposit funds into a vault, where an administrator can deploy liquidity to [Kamino Lending (kLend)](https://github.com/Kamino-Finance/klend) to earn yield.

## Overview

```
Users ──deposit──► [YieldVault] ──admin deploys──► [Kamino kLend]
  ▲                     │                              │
  └────withdraw─────────┴──────────yield───────────────┘
```

- **Users** deposit whitelisted tokens (e.g., USDC) and earn pro-rata yield
- **Vault Admin** deploys idle funds to Kamino and manages vault parameters
- **Super Admin** manages the global token whitelist

## Key Features

| Feature | Details |
|---------|---------|
| Token Whitelist | Configurable list of accepted tokens (max 10) |
| Pro-rata Yield | Yield index pattern for fair distribution |
| Admin Commission | 0-50% configurable fee on yield |
| Account-based Tracking | Per-user deposit accounts (no LP tokens) |
| Kamino Integration | CPI to kLend for lending yield |

## Instructions

### Protocol Admin (Super Admin)
- `initialize_config` - Set up protocol with initial token whitelist
- `update_whitelist` - Add/remove tokens from whitelist
- `transfer_super_admin` - Transfer super admin role

### Vault Admin
- `initialize_vault` - Create vault for a whitelisted token
- `update_kamino_reserve` - Configure target Kamino reserve
- `update_admin_commission` - Adjust commission rate (max 50%)
- `deploy_to_kamino` - Move idle funds to Kamino lending
- `withdraw_from_kamino` - Pull funds back from Kamino
- `claim_admin_commission` - Withdraw accumulated commission
- `transfer_vault_admin` - Transfer vault admin role

### Users
- `deposit` - Deposit tokens into vault
- `withdraw` - Withdraw tokens + accrued yield

### Permissionless
- `harvest_yield` - Update yield index from Kamino earnings

## Account Structure

### VaultConfig (Global Singleton)
- Super admin pubkey
- Whitelisted token mints

### Vault (Per Token)
- Admin, token mint, yield index
- Admin commission rate & pending commission
- Kamino reserve configuration
- Amount deployed to Kamino

### UserDeposit (Per User Per Vault)
- Deposited amount
- Yield index at deposit time

## Yield Calculation

Uses a yield index pattern (scaled by 1e18):

```
user_yield = deposited_amount × (current_index - entry_index) / 1e18
```

When yield is harvested:
1. Calculate gross yield from Kamino position
2. Deduct admin commission
3. Update yield index: `new_index = old_index + (net_yield × 1e18 / total_deposits)`

## Build & Deploy

```bash
# Build
anchor build

# Test
anchor test

# Deploy
anchor deploy
```

## Program IDs

- **YieldVault**: `AbMAoZDvw2ZyPtikENJz3uLvZP1rxVxWHWp4x7N4UoHa`
- **Kamino kLend**: `KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD`

## Dependencies

- Anchor 0.32.1
- anchor-spl 0.32.1

## License

See [LICENSE](LICENSE) file.


