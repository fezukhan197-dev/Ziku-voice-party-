const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_uid_101";
const BOB_UID = "bob_uid_202";
const CHARLIE_UID = "charlie_uid_303";

const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

function pastDate(msOffset = 2000) {
  return new Date(Date.now() - msOffset);
}

test("Unauthenticated users cannot read or write any collection", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection("rooms").where("active", "==", true).get());
  await assertFails(unauthDb.collection("public_profiles").where("searchable", "==", true).get());
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).get());
});

test("UserPrivate: owner create, partial update, cross-user denial & immutable fields", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const created = pastDate(5000);

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set({
      userId: ALICE_UID,
      zikuId: "1004829",
      displayName: "Ziku King",
      photoUrl: "",
      email: "alice@example.com",
      coins: 5000000,
      xp: 0,
      userLevel: 1,
      claimedMilestones: [],
      vipLevel: 0,
      svipLevel: 0,
      equippedFrame: "NONE",
      securityPinEnabled: false,
      twoFactorEnabled: false,
      inviteCode: "ZIKU4829",
      invitedCount: 0,
      createdAt: created,
      updatedAt: created,
    })
  );

  // Owner partial update (wallet + level + VIP)
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).update({
      coins: 35000000,
      userLevel: 10,
      claimedMilestones: [10],
      vipLevel: 3,
      equippedFrame: "VIP_3",
      updatedAt: pastDate(1000),
    })
  );

  // Reject immutable zikuId change
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      zikuId: "9999999",
      updatedAt: pastDate(500),
    })
  );

  // Reject cross-user read or write
  await assertFails(bobDb.collection("users").doc(ALICE_UID).get());
  await assertFails(
    bobDb.collection("users").doc(ALICE_UID).update({
      coins: 0,
      updatedAt: pastDate(500),
    })
  );

  // Reject ghost field on create
  await assertFails(
    bobDb.collection("users").doc(BOB_UID).set({
      userId: BOB_UID,
      zikuId: "2008811",
      displayName: "Bob",
      coins: 1000,
      xp: 0,
      userLevel: 1,
      vipLevel: 0,
      svipLevel: 0,
      equippedFrame: "NONE",
      isAdmin: true,
      createdAt: created,
      updatedAt: created,
    })
  );
});

test("PublicProfile: searchable list succeeds, unfiltered fails, cross-user update fails", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const created = pastDate(5000);

  await assertSucceeds(
    aliceDb.collection("public_profiles").doc(ALICE_UID).set({
      userId: ALICE_UID,
      zikuId: "1004829",
      displayName: "Ziku King",
      photoUrl: "",
      userLevel: 1,
      vipLevel: 2,
      svipLevel: 0,
      equippedFrame: "VIP_2",
      searchable: true,
      createdAt: created,
      updatedAt: created,
    })
  );

  // Filtered query succeeds
  await assertSucceeds(
    bobDb.collection("public_profiles").where("searchable", "==", true).get()
  );

  // Unfiltered query fails
  await assertFails(bobDb.collection("public_profiles").get());

  // Bob cannot overwrite Alice's public profile
  await assertFails(
    bobDb.collection("public_profiles").doc(ALICE_UID).update({
      displayName: "Hacked",
      updatedAt: pastDate(500),
    })
  );
});

test("VoiceRoom, 9 Seats, and RoomMessages: host create, participant seat claim/mute, gift rocket heat", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const created = pastDate(5000);
  const roomId = "room_india_101";

  await assertSucceeds(
    aliceDb.collection("rooms").doc(roomId).set({
      hostId: ALICE_UID,
      hostZikuId: "1004829",
      hostName: "Ziku King",
      hostVipLevel: 4,
      hostSvipLevel: 0,
      title: "Desi Midnight Party",
      country: "India",
      category: "Music",
      roomCode: "884120",
      active: true,
      activeCount: 1,
      rocketHeat: 0,
      createdAt: created,
      updatedAt: created,
    })
  );

  // Host creates seats 0 and 1
  await assertSucceeds(
    aliceDb.collection("rooms").doc(roomId).collection("seats").doc("0").set({
      seatIndex: 0,
      occupantUid: ALICE_UID,
      occupantZikuId: "1004829",
      occupantName: "Ziku King",
      occupantPhotoUrl: "",
      vipLevel: 4,
      svipLevel: 0,
      equippedFrame: "VIP_4",
      muted: false,
      locked: false,
      updatedAt: created,
    })
  );
  await assertSucceeds(
    aliceDb.collection("rooms").doc(roomId).collection("seats").doc("1").set({
      seatIndex: 1,
      occupantUid: "",
      occupantZikuId: "",
      occupantName: "",
      occupantPhotoUrl: "",
      vipLevel: 0,
      svipLevel: 0,
      equippedFrame: "NONE",
      muted: true,
      locked: false,
      updatedAt: created,
    })
  );

  // Active rooms filtered query succeeds, unfiltered fails
  await assertSucceeds(bobDb.collection("rooms").where("active", "==", true).get());
  await assertFails(bobDb.collection("rooms").get());

  // Seat query aligned with rules
  await assertSucceeds(
    bobDb.collection("rooms").doc(roomId).collection("seats").where("seatIndex", ">=", 0).orderBy("seatIndex").get()
  );

  // Bob claims empty seat 1 and unmutes himself
  await assertSucceeds(
    bobDb.collection("rooms").doc(roomId).collection("seats").doc("1").update({
      occupantUid: BOB_UID,
      occupantZikuId: "2008811",
      occupantName: "Bob",
      occupantPhotoUrl: "",
      vipLevel: 1,
      svipLevel: 0,
      equippedFrame: "VIP_1",
      muted: false,
      updatedAt: pastDate(1000),
    })
  );

  // Bob cannot hijack Alice's occupied seat 0
  await assertFails(
    bobDb.collection("rooms").doc(roomId).collection("seats").doc("0").update({
      occupantUid: BOB_UID,
      occupantName: "Hijack",
      updatedAt: pastDate(500),
    })
  );

  // Bob sends a rocket gift (updates rocketHeat + writes RoomMessage)
  await assertSucceeds(
    bobDb.collection("rooms").doc(roomId).update({
      rocketHeat: 500,
      updatedAt: pastDate(900),
    })
  );
  await assertFails(
    bobDb.collection("rooms").doc(roomId).update({
      title: "Hacked Room Title",
      updatedAt: pastDate(900),
    })
  );
  await assertSucceeds(
    bobDb.collection("rooms").doc(roomId).collection("messages").doc("msg_1").set({
      roomId,
      senderId: BOB_UID,
      senderZikuId: "2008811",
      senderName: "Bob",
      vipLevel: 1,
      svipLevel: 0,
      text: "Sent Golden Rocket!",
      msgType: "ROCKET",
      giftName: "Golden Rocket",
      giftCoins: 50000,
      createdAt: pastDate(800),
    })
  );
  await assertSucceeds(
    bobDb.collection("rooms").doc(roomId).collection("messages").where("roomId", "==", roomId).get()
  );
});

test("DirectChat & DirectMessages: only participants can read/write", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const charlieDb = testEnv.authenticatedContext(CHARLIE_UID).firestore();
  const created = pastDate(4000);
  const chatId = `${ALICE_UID}_${BOB_UID}`;

  await assertSucceeds(
    aliceDb.collection("direct_chats").doc(chatId).set({
      participantIds: [ALICE_UID, BOB_UID],
      peer1Uid: ALICE_UID,
      peer1Name: "Alice",
      peer1ZikuId: "1004829",
      peer2Uid: BOB_UID,
      peer2Name: "Bob",
      peer2ZikuId: "2008811",
      lastMessage: "Namaste!",
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    bobDb.collection("direct_chats").where("participantIds", "array-contains", BOB_UID).get()
  );
  await assertSucceeds(
    bobDb.collection("direct_chats").doc(chatId).collection("messages").doc("dm_1").set({
      participantIds: [ALICE_UID, BOB_UID],
      senderId: BOB_UID,
      senderName: "Bob",
      text: "Hey Alice!",
      createdAt: pastDate(1000),
    })
  );
  await assertSucceeds(
    aliceDb.collection("direct_chats").doc(chatId).collection("messages").where("participantIds", "array-contains", ALICE_UID).get()
  );

  // Charlie (non-participant) cannot read chat, read message, list unfiltered, or send message
  await assertFails(charlieDb.collection("direct_chats").doc(chatId).get());
  await assertFails(charlieDb.collection("direct_chats").doc(chatId).collection("messages").doc("dm_1").get());
  await assertFails(charlieDb.collection("direct_chats").doc(chatId).collection("messages").get());
  await assertFails(
    charlieDb.collection("direct_chats").doc(chatId).collection("messages").doc("dm_2").set({
      participantIds: [ALICE_UID, BOB_UID],
      senderId: CHARLIE_UID,
      senderName: "Charlie",
      text: "Snooping",
      createdAt: pastDate(500),
    })
  );
});

test("Notifications, SupportTickets, and WalletTransactions: strictly owner-scoped", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const created = pastDate(2000);

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("notifications").doc("n1").set({
      userId: ALICE_UID,
      title: "App Glitch Alert",
      body: "Audio patch deployed cleanly.",
      category: "GLITCH_ALERT",
      unread: true,
      createdAt: created,
    })
  );
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("support_tickets").doc("t1").set({
      userId: ALICE_UID,
      zikuId: "1004829",
      subject: "Mic echo",
      description: "Hearing minor echo in room 884120.",
      status: "OPEN",
      createdAt: created,
    })
  );
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("transactions").doc("tx1").set({
      userId: ALICE_UID,
      title: "Wallet Recharge Rs.100",
      amountCoins: 3000000,
      amountInr: 100,
      txType: "RECHARGE",
      createdAt: created,
    })
  );

  await assertFails(bobDb.collection("users").doc(ALICE_UID).collection("notifications").get());
  await assertFails(bobDb.collection("users").doc(ALICE_UID).collection("transactions").get());
});

test("Store, Medals, CP Space, CD-KEY, Rocket Tier & FamilyGroup security rules", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const created = pastDate(3000);

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set({
      userId: ALICE_UID,
      zikuId: "101168422",
      displayName: "Fezu Khan",
      coins: 100000000,
      xp: 5000,
      userLevel: 5,
      vipLevel: 1,
      svipLevel: 0,
      equippedFrame: "NONE",
      gender: "MALE",
      ownedVehicles: [],
      equippedVehicle: "NONE",
      ownedFrames: [],
      ownedThemes: [],
      equippedTheme: "NONE",
      ownedMedals: [],
      showcaseMedals: [],
      cpPartnerUid: "",
      cpPartnerName: "",
      cpPartnerZikuId: "",
      cpLevel: 0,
      familyId: "",
      familyName: "",
      redeemedCdKeys: [],
      welcomeBonusClaimed: true,
      dailyTaskClaimedDays: [],
      dailyTaskLastClaimEpochDay: 0,
      createdAt: created,
      updatedAt: created,
    })
  );

  // Store purchase, Medal equip, CP bind, Daily Task & CD-KEY redeem partial updates succeed
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).update({
      coins: 102500000,
      ownedVehicles: ["VEH_PINK_KOI"],
      equippedVehicle: "VEH_PINK_KOI",
      ownedMedals: ["MEDAL_CP_MEMORIAL"],
      showcaseMedals: ["MEDAL_CP_MEMORIAL"],
      cpPartnerUid: BOB_UID,
      cpPartnerName: "Bob",
      cpPartnerZikuId: "2008811",
      cpLevel: 1,
      redeemedCdKeys: ["ZIKU2026"],
      dailyTaskClaimedDays: [1],
      dailyTaskLastClaimEpochDay: 20500,
      updatedAt: pastDate(1000),
    })
  );

  // welcomeBonusClaimed cannot be flipped after account creation
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      welcomeBonusClaimed: false,
      updatedAt: pastDate(950),
    })
  );

  // New WalletTransaction types succeed
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("transactions").doc("tx_store").set({
      userId: ALICE_UID,
      title: "Store Purchase: Sakura Koi",
      amountCoins: -2500000,
      amountInr: 0,
      txType: "STORE_BUY",
      createdAt: pastDate(900),
    })
  );
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("transactions").doc("tx_cdkey").set({
      userId: ALICE_UID,
      title: "CD-KEY Redeemed: ZIKU2026",
      amountCoins: 5000000,
      amountInr: 0,
      txType: "CDKEY_REDEEM",
      createdAt: pastDate(850),
    })
  );
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("transactions").doc("tx_daily").set({
      userId: ALICE_UID,
      title: "Daily Task Day 1 (1 Million Coins)",
      amountCoins: 1000000,
      amountInr: 0,
      txType: "DAILY_TASK",
      createdAt: pastDate(800),
    })
  );

  // FamilyGroup create, list, join update, and cross-leader immutable guard
  const famId = "fam_royal_1";
  await assertSucceeds(
    aliceDb.collection("families").doc(famId).set({
      name: "ZIKU ROYAL",
      motto: "United We Party!",
      leaderUid: ALICE_UID,
      leaderName: "Fezu Khan",
      memberUids: [ALICE_UID],
      memberCount: 1,
      weeklyScoreCoins: 500000,
      active: true,
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertSucceeds(bobDb.collection("families").where("active", "==", true).get());
  await assertFails(bobDb.collection("families").get());
  await assertSucceeds(
    bobDb.collection("families").doc(famId).update({
      memberUids: [ALICE_UID, BOB_UID],
      memberCount: 2,
      weeklyScoreCoins: 600000,
      updatedAt: pastDate(700),
    })
  );
  await assertFails(
    bobDb.collection("families").doc(famId).update({
      leaderUid: BOB_UID,
      updatedAt: pastDate(600),
    })
  );
  await assertFails(bobDb.collection("families").doc(famId).delete());
});

