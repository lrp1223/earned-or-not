/*
 * Copyright (C) 2026 上海亿保健康管理有限公司版权所有。
 */

package com.earnedornot.service.impl;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * 拱猪结算口径锁定测试。
 * 规则基准见项目 AGENTS.md「拱猪规则基准」：满红净 +200、大满贯 +400、
 * 变压器 C10 与非零分牌同收 ×2 / 单独收下 +50（0 分红桃 H2/H3/H4 不算非零分牌）、队友分数平均。
 * 个人口径用 settlePlayerScore 锁定；calculateFinalScores 仅锁定队友平均。
 * 前端 gameGongzhu.js 的同名结算逻辑改动时，须保持与本用例口径一致。
 *
 * @author lirongpeng, AI
 * @date 2026-11-29
 * @desc 拱猪在线对战结算规则单测
 */
class GameServiceImplTest {

    private final GameServiceImpl gameService = new GameServiceImpl(null);

    private static Map<String, String> card(String id) {
        Map<String, String> c = new LinkedHashMap<>();
        c.put("id", id);
        c.put("suit", id.substring(0, 1));
        c.put("rank", id.substring(1));
        return c;
    }

    private static List<Map<String, String>> collected(String... ids) {
        List<Map<String, String>> list = new ArrayList<>();
        for (String id : ids) list.add(card(id));
        return list;
    }

    private static final String[] ALL_HEARTS = {
            "H2", "H3", "H4", "H5", "H6", "H7", "H8", "H9", "H10", "HJ", "HQ", "HK", "HA"
    };

    // ========== 个人结算口径（settlePlayerScore） ==========

    @Test
    void transformerAloneWithZeroValueHeartsGetsBonus() {
        // 回归：C10 + 0 分红桃（H2/H3/H4）曾因「有其他红桃」误判走 ×2 得 0 分，应为 +50
        assertEquals(50, gameService.settlePlayerScore(0, collected("C10", "H2", "H3")));
    }

    @Test
    void transformerAloneGetsFifty() {
        assertEquals(50, gameService.settlePlayerScore(0, collected("C10")));
    }

    @Test
    void transformerDoublesPigPenalty() {
        assertEquals(-200, gameService.settlePlayerScore(-100, collected("SQ", "C10")));
    }

    @Test
    void allHeartsBonusNetsPlusTwoHundred() {
        // 满红：红桃原始 -200，+400 后净 +200
        assertEquals(200, gameService.settlePlayerScore(-200, collected(ALL_HEARTS)));
    }

    @Test
    void grandSlamScoresFourHundred() {
        // 大满贯：猪+100、羊+100、红桃+200 = 400（不再叠加满红 +400）
        List<String> grandSlam = new ArrayList<>(Arrays.asList(ALL_HEARTS));
        grandSlam.add("SQ");
        grandSlam.add("DJ");
        assertEquals(400, gameService.settlePlayerScore(-200, collected(grandSlam.toArray(new String[0]))));
    }

    @Test
    void grandSlamWithTransformerDoublesToEightHundred() {
        List<String> grandSlam = new ArrayList<>(Arrays.asList(ALL_HEARTS));
        grandSlam.add("SQ");
        grandSlam.add("DJ");
        grandSlam.add("C10");
        assertEquals(800, gameService.settlePlayerScore(-200, collected(grandSlam.toArray(new String[0]))));
    }

    @Test
    void plainScoresPassThrough() {
        // 无特殊牌：按原始分直接结算
        assertEquals(-30, gameService.settlePlayerScore(-30, collected("H5")));
        assertEquals(100, gameService.settlePlayerScore(100, collected()));
    }

    // ========== 队友平均（calculateFinalScores） ==========

    @Test
    void teammateScoresAreAveraged() {
        Map<Integer, Integer> teams = new LinkedHashMap<>();
        teams.put(0, 2); teams.put(2, 0); teams.put(1, 3); teams.put(3, 1);
        // optimized[0]=100、optimized[2]=60 → 两人各 80；另一队 0
        List<List<Map<String, String>>> empty = new ArrayList<>();
        for (int i = 0; i < 4; i++) empty.add(collected());
        List<Integer> result = gameService.calculateFinalScores(
                Arrays.asList(100, 0, 60, 0), empty, teams);
        assertEquals(80, result.get(0));
        assertEquals(80, result.get(2));
        assertEquals(0, result.get(1));
        assertEquals(0, result.get(3));
    }
}
