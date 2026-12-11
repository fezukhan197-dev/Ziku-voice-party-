package com.example

import com.example.audio.WelcomeVoiceLauncher
import com.example.data.ZikuCatalog
import com.example.data.countryFlagFor
import com.example.data.formatGameChip
import com.example.data.formatIndianCoins
import com.example.ui.CrashPhase
import com.example.ui.GreedyGameState
import com.example.ui.GreedyPhase
import com.example.ui.LuckyFruitGameState
import com.example.ui.RocketCrashState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ExampleUnitTest {

    @Test
    fun `lucky fruit and greedy wheel catalogs match expected slots and multipliers`() {
        assertEquals(8, ZikuCatalog.luckyFruitSlots.size)
        assertEquals(
            listOf(5, 5, 5, 5, 10, 15, 25, 45),
            ZikuCatalog.luckyFruitSlots.map { it.multiplier }
        )

        assertEquals(8, ZikuCatalog.greedySlots.size)
        assertEquals(
            listOf("apple", "lemon", "strawberry", "mango", "fish", "burger", "pizza", "chicken"),
            ZikuCatalog.greedySlots.map { it.id }
        )
        assertEquals(
            listOf(5, 5, 5, 5, 10, 15, 25, 45),
            ZikuCatalog.greedySlots.map { it.multiplier }
        )
    }

    @Test
    fun `chip options and chest milestones match cabinet specs`() {
        assertEquals(
            listOf(1_000L, 5_000L, 10_000L, 50_000L, 100_000L, 500_000L),
            ZikuCatalog.greedyChipOptions
        )
        assertEquals(
            listOf("1K", "5K", "10K", "50K", "100K", "500K"),
            ZikuCatalog.greedyChipOptions.map { formatGameChip(it) }
        )
        assertEquals(
            listOf("5M", "50M", "250M", "500M", "2.5B"),
            ZikuCatalog.chestMilestones.map { it.second }
        )
    }

    @Test
    fun `indian coin formatting formats lakhs and crores cleanly`() {
        assertEquals("500", formatIndianCoins(500L))
        assertEquals("10K", formatIndianCoins(10_000L))
        assertEquals("30 Lakh", formatIndianCoins(3_000_000L))
        assertEquals("1 Cr", formatIndianCoins(10_000_000L))
    }

    @Test
    fun `game initial timers and available coin holds compute accurately`() {
        val lucky = LuckyFruitGameState(bets = mapOf("orange" to 5_000L, "mango" to 10_000L))
        assertEquals(30, lucky.remainingSeconds)
        assertEquals(GreedyPhase.BETTING, lucky.phase)
        assertEquals(15_000L, lucky.effectiveAvailableCoins(30_000L))

        val greedy = GreedyGameState(bets = mapOf("pizza" to 20_000L))
        assertEquals(30, greedy.remainingSeconds)
        assertEquals(10_000L, greedy.effectiveAvailableCoins(30_000L))

        val crash = RocketCrashState(betCoins = 12_000L)
        assertEquals(10, crash.remainingSeconds)
        assertEquals(CrashPhase.BETTING, crash.phase)
        assertEquals(18_000L, crash.effectiveAvailableCoins(30_000L))
    }

    @Test
    fun `vip svip and wallet packages cover full tiers`() {
        assertEquals(9, ZikuCatalog.vipTiers.size)
        assertEquals(9, ZikuCatalog.svipTiers.size)
        assertEquals(100, ZikuCatalog.walletPackages.first().priceInr)
        assertEquals(3_000_000L, ZikuCatalog.walletPackages.first().coins)
        assertEquals(10_000, ZikuCatalog.walletPackages.last().priceInr)
        assertTrue(ZikuCatalog.countries.any { it.name == "India" && countryFlagFor("India") == "🇮🇳" })
        assertTrue(ZikuCatalog.countries.any { it.name == "Pakistan" })
        assertTrue(ZikuCatalog.countries.any { it.name == "France" })
    }

    @Test
    fun `welcome voice dialogue matches exact requested English text`() {
        assertEquals(
            "A very warm welcome to ZIKU PARTY!",
            WelcomeVoiceLauncher.WELCOME_DIALOGUE
        )
    }

    @Test
    fun `store, medals, level privileges, family rewards, rocket tiers and cdkeys are populated`() {
        assertTrue(ZikuCatalog.storeItems.any { it.category == com.example.data.StoreCategory.VEHICLE })
        assertTrue(ZikuCatalog.storeItems.any { it.category == com.example.data.StoreCategory.AVATAR_FRAME })
        assertTrue(ZikuCatalog.storeItems.any { it.category == com.example.data.StoreCategory.THEME })
        assertTrue(ZikuCatalog.findFrameSpec("STORE_FRAME_FROST") != null)

        assertTrue(ZikuCatalog.medals.any { it.scope == com.example.data.MedalScope.PERSONAL_ACHIEVEMENT })
        assertTrue(ZikuCatalog.medals.any { it.scope == com.example.data.MedalScope.ROOM_ACTIVITY })

        val sections = ZikuCatalog.levelPrivilegeSections.map { it.section }.toSet()
        assertTrue(sections.containsAll(listOf("Level Medal", "VIP", "Coins", "Personal Badge", "Vehicle", "Avatar Frame", "Custom ID")))

        assertEquals(6, ZikuCatalog.cpPrivileges.size)
        assertEquals(3, ZikuCatalog.seededTopFamilies.size)
        assertTrue(ZikuCatalog.familyRoleRewards.containsKey("Leader"))
        assertTrue(ZikuCatalog.familyRoleRewards.containsKey("Member"))

        assertEquals(listOf(1, 2, 3), ZikuCatalog.rocketEventTiers.map { it.tierLevel })
        assertEquals(
            listOf(20_000_000L, 60_000_000L, 100_000_000L),
            ZikuCatalog.rocketEventTiers.map { it.fuelTargetCoins }
        )
        assertEquals(5_000_000L, ZikuCatalog.validCdKeys["ZIKU2026"]?.bonusCoins)
    }

    @Test
    fun `daily task schedule and categorized 2M 5M 6M gifts match specifications`() {
        assertEquals(7, ZikuCatalog.dailyTaskSchedule.size)
        assertEquals(
            listOf(1_000_000L, 500_000L, 1_000_000L, 500_000L, 1_000_000L, 500_000L, 1_000_000L),
            ZikuCatalog.dailyTaskSchedule.map { it.coins }
        )

        val luckyCombos = ZikuCatalog.gifts.filter { it.category == com.example.data.GiftCategory.LUCKY_COMBO }
        assertTrue(luckyCombos.isNotEmpty())
        assertTrue(luckyCombos.all { it.isCombo })

        val relationshipGifts = ZikuCatalog.gifts.filter { it.category == com.example.data.GiftCategory.RELATIONSHIP }
        assertTrue(relationshipGifts.any { it.coins == 2_000_000L })
        assertTrue(relationshipGifts.any { it.coins == 5_000_000L })
        assertTrue(relationshipGifts.any { it.coins == 6_000_000L })

        val familyGifts = ZikuCatalog.gifts.filter { it.category == com.example.data.GiftCategory.FAMILY }
        assertTrue(familyGifts.any { it.coins == 2_000_000L })
        assertTrue(familyGifts.any { it.coins == 5_000_000L })
        assertTrue(familyGifts.any { it.coins == 6_000_000L })
    }
}

