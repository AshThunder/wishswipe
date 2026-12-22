use super::*;
use soroban_sdk::{
    testutils::{Address as _, Events, Ledger},
    token::{Client as TokenClient, StellarAssetClient},
    Env, String,
};

fn setup() -> (
    Env,
    WishSwipeEscrowClient<'static>,
    Address,
    Address,
    Address,
    Address,
    Address,
) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|li| {
        li.timestamp = 1_700_000_000;
    });

    let contract_id = env.register(WishSwipeEscrow, ());
    let client = WishSwipeEscrowClient::new(&env, &contract_id);

    let admin = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(admin);
    let token_addr = sac.address();
    let sac_admin = StellarAssetClient::new(&env, &token_addr);

    let owner = Address::generate(&env);
    let ada = Address::generate(&env);
    let tunde = Address::generate(&env);

    sac_admin.mint(&ada, &500_0000000);
    sac_admin.mint(&tunde, &500_0000000);

    (env, client, contract_id, token_addr, owner, ada, tunde)
}

#[test]
fn add_item_validates_inputs_and_lists_items() {
    let (env, client, _cid, token, owner, _ada, _tunde) = setup();
    let deadline = env.ledger().timestamp() + 86_400;

    // Invalid price
    let res = client.try_add_item(
        &owner,
        &token,
        &String::from_str(&env, "Headphones"),
        &String::from_str(&env, "audio"),
        &0,
        &deadline,
    );
    assert_eq!(res, Err(Ok(Error::InvalidPrice)));

    // Empty title
    let res = client.try_add_item(
        &owner,
        &token,
        &String::from_str(&env, ""),
        &String::from_str(&env, "audio"),
        &50_0000000,
        &deadline,
    );
    assert_eq!(res, Err(Ok(Error::InvalidTitle)));

    // Past deadline
    let res = client.try_add_item(
        &owner,
        &token,
        &String::from_str(&env, "Headphones"),
        &String::from_str(&env, "audio"),
        &50_0000000,
        &env.ledger().timestamp(),
    );
    assert_eq!(res, Err(Ok(Error::InvalidDeadline)));

    // Valid item
    let id = client.add_item(
        &owner,
        &token,
        &String::from_str(&env, "Sony WH-1000XM5 Headphones"),
        &String::from_str(&env, "audio"),
        &50_0000000,
        &deadline,
    );
    assert_eq!(id, 1);
    assert_eq!(client.get_item_count(), 1);
    let items = client.list_items();
    assert_eq!(items.len(), 1);
    assert_eq!(items.get(0).unwrap().price, 50_0000000);
}

#[test]
fn contribute_caps_overpay_and_marks_funded_at_exact_price() {
    let (env, client, cid, token, owner, ada, tunde) = setup();
    let deadline = env.ledger().timestamp() + 86_400;
    let tok = TokenClient::new(&env, &token);

    let id = client.add_item(
        &owner,
        &token,
        &String::from_str(&env, "Studio Headphones"),
        &String::from_str(&env, "audio"),
        &50_0000000,
        &deadline,
    );

    // Ada chips in 30 XLM
    let after_ada = client.contribute(&ada, &id, &30_0000000);
    assert_eq!(after_ada.funded, 30_0000000);
    assert_eq!(after_ada.status, ItemStatus::Active);
    assert_eq!(client.get_contribution(&id, &ada), 30_0000000);
    assert_eq!(tok.balance(&cid), 30_0000000);

    // Tunde tries to overpay (25 XLM when only 20 XLM remains) -> rejected!
    let overpay = client.try_contribute(&tunde, &id, &25_0000000);
    assert_eq!(overpay, Err(Ok(Error::ExceedsRemaining)));

    // Tunde chips in the exact remaining 20 XLM -> status flips to Funded
    let after_tunde = client.contribute(&tunde, &id, &20_0000000);
    // Events emitted on the funding call: transfer + ContributedEvent + ItemFundedEvent
    assert!(env.events().all().events().len() >= 2);
    assert_eq!(after_tunde.funded, 50_0000000);
    assert_eq!(after_tunde.status, ItemStatus::Funded);
    assert_eq!(after_tunde.contributors.len(), 2);
    assert_eq!(tok.balance(&cid), 50_0000000);

    // Further contribution after Funded is rejected
    let extra = client.try_contribute(&ada, &id, &1_0000000);
    assert_eq!(extra, Err(Ok(Error::ItemNotActive)));
}

#[test]
fn owner_claims_funded_item_and_non_owner_cannot() {
    let (env, client, cid, token, owner, ada, tunde) = setup();
    let deadline = env.ledger().timestamp() + 86_400;
    let tok = TokenClient::new(&env, &token);

    let id = client.add_item(
        &owner,
        &token,
        &String::from_str(&env, "Espresso Machine"),
        &String::from_str(&env, "kitchen"),
        &40_0000000,
        &deadline,
    );

    // Cannot claim while still active
    client.contribute(&ada, &id, &15_0000000);
    assert_eq!(client.try_claim(&owner, &id), Err(Ok(Error::ItemNotFunded)));

    // Finish funding
    client.contribute(&tunde, &id, &25_0000000);

    // Non-owner cannot claim
    assert_eq!(client.try_claim(&ada, &id), Err(Ok(Error::NotOwner)));

    // Owner claims full 40 XLM
    let claimed = client.claim(&owner, &id);
    assert_eq!(claimed, 40_0000000);
    assert_eq!(tok.balance(&owner), 40_0000000);
    assert_eq!(tok.balance(&cid), 0);
    assert_eq!(client.get_item(&id).status, ItemStatus::Claimed);

    // Double claim rejected
    assert_eq!(client.try_claim(&owner, &id), Err(Ok(Error::ItemNotFunded)));
}

#[test]
fn refund_all_returns_exact_shares_after_deadline() {
    let (env, client, cid, token, owner, ada, tunde) = setup();
    let deadline = env.ledger().timestamp() + 3_600;
    let tok = TokenClient::new(&env, &token);

    let id = client.add_item(
        &owner,
        &token,
        &String::from_str(&env, "35mm Film Camera"),
        &String::from_str(&env, "camera"),
        &100_0000000,
        &deadline,
    );

    // Ada contributes twice, Tunde contributes once; total 45 < 100
    client.contribute(&ada, &id, &10_0000000);
    client.contribute(&ada, &id, &15_0000000);
    client.contribute(&tunde, &id, &20_0000000);
    assert_eq!(client.get_item(&id).contributors.len(), 2);
    assert_eq!(tok.balance(&ada), 475_0000000);
    assert_eq!(tok.balance(&tunde), 480_0000000);

    // Refund before deadline rejected
    assert_eq!(
        client.try_refund_all(&ada, &id),
        Err(Ok(Error::DeadlineNotReached))
    );

    // Advance ledger past deadline
    env.ledger().with_mut(|li| {
        li.timestamp = deadline + 1;
    });

    // Late contribution rejected
    assert_eq!(
        client.try_contribute(&tunde, &id, &55_0000000),
        Err(Ok(Error::DeadlinePassed))
    );

    // Anyone can trigger refund_all
    let refunded = client.refund_all(&tunde, &id);
    assert_eq!(refunded, 45_0000000);
    assert_eq!(tok.balance(&ada), 500_0000000);
    assert_eq!(tok.balance(&tunde), 500_0000000);
    assert_eq!(tok.balance(&cid), 0);
    assert_eq!(client.get_item(&id).status, ItemStatus::Refunded);
    assert_eq!(client.get_contribution(&id, &ada), 0);

    // Second refund rejected
    assert_eq!(
        client.try_refund_all(&ada, &id),
        Err(Ok(Error::ItemNotActive))
    );
}

#[test]
fn rejects_zero_amount_missing_item_and_empty_refund() {
    let (env, client, _cid, token, owner, ada, _tunde) = setup();
    let deadline = env.ledger().timestamp() + 1_000;

    // Missing item
    assert_eq!(client.try_get_item(&99), Err(Ok(Error::ItemNotFound)));
    assert_eq!(
        client.try_contribute(&ada, &99, &10_0000000),
        Err(Ok(Error::ItemNotFound))
    );

    let id = client.add_item(
        &owner,
        &token,
        &String::from_str(&env, "Mechanical Keyboard"),
        &String::from_str(&env, "desk"),
        &35_0000000,
        &deadline,
    );

    // Zero or negative amount
    assert_eq!(
        client.try_contribute(&ada, &id, &0),
        Err(Ok(Error::InvalidAmount))
    );
    assert_eq!(
        client.try_contribute(&ada, &id, &-5),
        Err(Ok(Error::InvalidAmount))
    );

    // Expired with 0 funded -> NothingToRefund
    env.ledger().with_mut(|li| {
        li.timestamp = deadline + 1;
    });
    assert_eq!(
        client.try_refund_all(&owner, &id),
        Err(Ok(Error::NothingToRefund))
    );
}
