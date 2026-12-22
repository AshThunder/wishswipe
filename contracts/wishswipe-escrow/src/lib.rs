#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, Env, String,
    Vec,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    InvalidPrice = 1,
    InvalidTitle = 2,
    InvalidDeadline = 3,
    ItemNotFound = 4,
    ItemNotActive = 5,
    InvalidAmount = 6,
    ExceedsRemaining = 7,
    DeadlinePassed = 8,
    NotOwner = 9,
    ItemNotFunded = 10,
    DeadlineNotReached = 11,
    NothingToRefund = 12,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum ItemStatus {
    Active = 0,
    Funded = 1,
    Claimed = 2,
    Refunded = 3,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct WishItem {
    pub id: u64,
    pub owner: Address,
    pub token: Address,
    pub title: String,
    pub category: String,
    pub price: i128,
    pub funded: i128,
    pub deadline: u64,
    pub status: ItemStatus,
    pub contributors: Vec<Address>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    NextId,
    Item(u64),
    Contribution(u64, Address),
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ItemAddedEvent {
    #[topic]
    pub item_id: u64,
    #[topic]
    pub owner: Address,
    pub price: i128,
    pub deadline: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ContributedEvent {
    #[topic]
    pub item_id: u64,
    #[topic]
    pub contributor: Address,
    pub amount: i128,
    pub funded: i128,
    pub price: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ItemFundedEvent {
    #[topic]
    pub item_id: u64,
    #[topic]
    pub owner: Address,
    pub total: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ItemClaimedEvent {
    #[topic]
    pub item_id: u64,
    #[topic]
    pub owner: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ItemRefundedEvent {
    #[topic]
    pub item_id: u64,
    pub total_refunded: i128,
    pub contributor_count: u32,
}

#[contract]
pub struct WishSwipeEscrow;

#[contractimpl]
impl WishSwipeEscrow {
    /// Add a new wishlist item backed by this escrow contract.
    pub fn add_item(
        env: Env,
        owner: Address,
        token: Address,
        title: String,
        category: String,
        price: i128,
        deadline: u64,
    ) -> Result<u64, Error> {
        owner.require_auth();

        if price <= 0 {
            return Err(Error::InvalidPrice);
        }
        if title.is_empty() || title.len() > 80 {
            return Err(Error::InvalidTitle);
        }
        if deadline <= env.ledger().timestamp() {
            return Err(Error::InvalidDeadline);
        }

        let item_id: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextId)
            .unwrap_or(1u64);

        let item = WishItem {
            id: item_id,
            owner: owner.clone(),
            token,
            title,
            category,
            price,
            funded: 0,
            deadline,
            status: ItemStatus::Active,
            contributors: Vec::new(&env),
        };

        env.storage().persistent().set(&DataKey::Item(item_id), &item);
        env.storage().instance().set(&DataKey::NextId, &(item_id + 1));

        ItemAddedEvent {
            item_id,
            owner,
            price,
            deadline,
        }
        .publish(&env);

        Ok(item_id)
    }

    /// Contribute tokens toward an active wishlist item.
    /// Rejects any amount that would push total funding past the item price.
    pub fn contribute(
        env: Env,
        contributor: Address,
        item_id: u64,
        amount: i128,
    ) -> Result<WishItem, Error> {
        contributor.require_auth();

        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }

        let mut item: WishItem = env
            .storage()
            .persistent()
            .get(&DataKey::Item(item_id))
            .ok_or(Error::ItemNotFound)?;

        if item.status != ItemStatus::Active {
            return Err(Error::ItemNotActive);
        }

        if env.ledger().timestamp() > item.deadline {
            return Err(Error::DeadlinePassed);
        }

        let remaining = item.price - item.funded;
        if amount > remaining {
            return Err(Error::ExceedsRemaining);
        }

        let token_client = token::Client::new(&env, &item.token);
        token_client.transfer(&contributor, &env.current_contract_address(), &amount);

        let contrib_key = DataKey::Contribution(item_id, contributor.clone());
        let prev: i128 = env.storage().persistent().get(&contrib_key).unwrap_or(0);
        if prev == 0 {
            item.contributors.push_back(contributor.clone());
        }
        env.storage().persistent().set(&contrib_key, &(prev + amount));

        item.funded += amount;
        let reached_goal = item.funded == item.price;
        if reached_goal {
            item.status = ItemStatus::Funded;
        }

        env.storage().persistent().set(&DataKey::Item(item_id), &item);

        ContributedEvent {
            item_id,
            contributor,
            amount,
            funded: item.funded,
            price: item.price,
        }
        .publish(&env);

        if reached_goal {
            ItemFundedEvent {
                item_id,
                owner: item.owner.clone(),
                total: item.funded,
            }
            .publish(&env);
        }

        Ok(item)
    }

    /// Owner claims the full pot once an item has reached 100% funding.
    pub fn claim(env: Env, owner: Address, item_id: u64) -> Result<i128, Error> {
        owner.require_auth();

        let mut item: WishItem = env
            .storage()
            .persistent()
            .get(&DataKey::Item(item_id))
            .ok_or(Error::ItemNotFound)?;

        if item.owner != owner {
            return Err(Error::NotOwner);
        }
        if item.status != ItemStatus::Funded {
            return Err(Error::ItemNotFunded);
        }

        let amount = item.funded;
        let token_client = token::Client::new(&env, &item.token);
        token_client.transfer(&env.current_contract_address(), &owner, &amount);

        item.status = ItemStatus::Claimed;
        env.storage().persistent().set(&DataKey::Item(item_id), &item);

        ItemClaimedEvent {
            item_id,
            owner,
            amount,
        }
        .publish(&env);

        Ok(amount)
    }

    /// Refund every contributor in full if the deadline has passed without reaching the goal.
    /// Callable by anyone so funds are never stranded.
    pub fn refund_all(env: Env, caller: Address, item_id: u64) -> Result<i128, Error> {
        caller.require_auth();

        let mut item: WishItem = env
            .storage()
            .persistent()
            .get(&DataKey::Item(item_id))
            .ok_or(Error::ItemNotFound)?;

        if item.status != ItemStatus::Active {
            return Err(Error::ItemNotActive);
        }
        if env.ledger().timestamp() <= item.deadline {
            return Err(Error::DeadlineNotReached);
        }
        if item.funded <= 0 {
            return Err(Error::NothingToRefund);
        }

        let token_client = token::Client::new(&env, &item.token);
        let mut total_refunded: i128 = 0;
        let mut count: u32 = 0;

        for contributor in item.contributors.iter() {
            let contrib_key = DataKey::Contribution(item_id, contributor.clone());
            let share: i128 = env.storage().persistent().get(&contrib_key).unwrap_or(0);
            if share > 0 {
                token_client.transfer(&env.current_contract_address(), &contributor, &share);
                env.storage().persistent().set(&contrib_key, &0i128);
                total_refunded += share;
                count += 1;
            }
        }

        item.status = ItemStatus::Refunded;
        env.storage().persistent().set(&DataKey::Item(item_id), &item);

        ItemRefundedEvent {
            item_id,
            total_refunded,
            contributor_count: count,
        }
        .publish(&env);

        Ok(total_refunded)
    }

    pub fn get_item(env: Env, item_id: u64) -> Result<WishItem, Error> {
        env.storage()
            .persistent()
            .get(&DataKey::Item(item_id))
            .ok_or(Error::ItemNotFound)
    }

    pub fn get_contribution(env: Env, item_id: u64, contributor: Address) -> i128 {
        env.storage()
            .persistent()
            .get(&DataKey::Contribution(item_id, contributor))
            .unwrap_or(0)
    }

    pub fn get_item_count(env: Env) -> u64 {
        let next: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextId)
            .unwrap_or(1u64);
        next.saturating_sub(1)
    }

    pub fn list_items(env: Env) -> Vec<WishItem> {
        let count = Self::get_item_count(env.clone());
        let mut items = Vec::new(&env);
        let mut id = 1u64;
        while id <= count {
            if let Some(item) = env.storage().persistent().get(&DataKey::Item(id)) {
                items.push_back(item);
            }
            id += 1;
        }
        items
    }
}

#[cfg(test)]
mod test;
