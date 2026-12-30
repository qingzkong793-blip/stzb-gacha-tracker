(function (root) {
  'use strict';

  /**
   * 率土之滨 四大阵营大小保底图鉴数据（共 132 位：小保底 57 位，大保底 75 位）
   * 依据用户提供的「率土之滨 · 卡池保底速查」图鉴截图逐条录入并校对数量。
   * - faction: 'qun' | 'shu' | 'wei' | 'wu'
   * - pity: 'small' (小保底) | 'big' (大保底)
   * - order: 原图鉴编号
   * - aliases: 常用别名 / 阵营简称 / 常见错别字容错
   */
  const FACTIONS = [
    { id: 'qun', name: '群雄', color: '#B48EFE', smallCount: 16, bigCount: 13 },
    { id: 'shu', name: '蜀汉', color: '#52C48A', smallCount: 16, bigCount: 27 },
    { id: 'wei', name: '魏晋', color: '#66A6FF', smallCount: 13, bigCount: 21 },
    { id: 'wu', name: '东吴', color: '#F2746B', smallCount: 12, bigCount: 14 },
  ];

  const DEFAULT_HEROES = [
    // ==================== 群雄 · 小保底 (16 位) ====================
    { id: 'qun_s_1', name: '兀突骨', faction: 'qun', pity: 'small', order: 1, aliases: ['群兀突骨'] },
    { id: 'qun_s_2', name: '华雄', faction: 'qun', pity: 'small', order: 2, aliases: ['群华雄'] },
    { id: 'qun_s_3', name: '吕姬', faction: 'qun', pity: 'small', order: 3, aliases: ['群吕姬'] },
    { id: 'qun_s_4', name: '张梁', faction: 'qun', pity: 'small', order: 4, aliases: ['群张梁'] },
    { id: 'qun_s_5', name: '高顺', faction: 'qun', pity: 'small', order: 5, aliases: ['群高顺'] },
    { id: 'qun_s_6', name: '张绣', faction: 'qun', pity: 'small', order: 6, aliases: ['群张绣'] },
    { id: 'qun_s_7', name: '张郃', faction: 'qun', pity: 'small', order: 7, aliases: ['群张郃', '张合'] },
    { id: 'qun_s_8', name: '庞德', faction: 'qun', pity: 'small', order: 8, aliases: ['群庞德'] },
    { id: 'qun_s_9', name: '木鹿大王', faction: 'qun', pity: 'small', order: 9, aliases: ['木鹿', '群木鹿'] },
    { id: 'qun_s_10', name: '董卓', faction: 'qun', pity: 'small', order: 10, aliases: ['群董卓'] },
    { id: 'qun_s_11', name: '李儒', faction: 'qun', pity: 'small', order: 11, aliases: ['群李儒'] },
    { id: 'qun_s_12', name: '董白', faction: 'qun', pity: 'small', order: 12, aliases: ['群董白'] },
    { id: 'qun_s_13', name: '张宝', faction: 'qun', pity: 'small', order: 13, aliases: ['群张宝'] },
    { id: 'qun_s_14', name: '张角', faction: 'qun', pity: 'small', order: 14, aliases: ['群张角'] },
    { id: 'qun_s_15', name: '甄洛', faction: 'qun', pity: 'small', order: 15, aliases: ['群甄洛', '甄姬'] },
    { id: 'qun_s_16', name: '群祝融', faction: 'qun', pity: 'small', order: 16, aliases: ['祝融', '祝融夫人'] },

    // ==================== 群雄 · 大保底 (13 位) ====================
    { id: 'qun_b_1', name: '袁绍', faction: 'qun', pity: 'big', order: 1, aliases: ['群袁绍'] },
    { id: 'qun_b_2', name: '袁术', faction: 'qun', pity: 'big', order: 2, aliases: ['群袁术'] },
    { id: 'qun_b_3', name: '陈宫', faction: 'qun', pity: 'big', order: 3, aliases: ['群陈宫'] },
    { id: 'qun_b_4', name: 'XP孟获', faction: 'qun', pity: 'big', order: 4, aliases: ['孟获', '群孟获', 'xp孟获'] },
    { id: 'qun_b_5', name: '司马徽', faction: 'qun', pity: 'big', order: 5, aliases: ['水镜', '水镜先生'] },
    { id: 'qun_b_6', name: '沮授', faction: 'qun', pity: 'big', order: 6, aliases: ['群沮授'] },
    { id: 'qun_b_7', name: '张宁', faction: 'qun', pity: 'big', order: 7, aliases: ['群张宁'] },
    { id: 'qun_b_8', name: '左慈', faction: 'qun', pity: 'big', order: 8, aliases: ['群左慈'] },
    { id: 'qun_b_9', name: '马腾', faction: 'qun', pity: 'big', order: 9, aliases: ['群马腾'] },
    { id: 'qun_b_10', name: '田丰', faction: 'qun', pity: 'big', order: 10, aliases: ['群田丰'] },
    { id: 'qun_b_11', name: '公孙瓒', faction: 'qun', pity: 'big', order: 11, aliases: ['群公孙瓒', '公孙赞'] },
    { id: 'qun_b_12', name: '马超', faction: 'qun', pity: 'big', order: 12, aliases: ['群马超'] },
    { id: 'qun_b_13', name: '群貂蝉', faction: 'qun', pity: 'big', order: 13, aliases: [] },

    // ==================== 蜀汉 · 小保底 (16 位) ====================
    { id: 'shu_s_1', name: '关兴', faction: 'shu', pity: 'small', order: 1, aliases: ['关兴张苞', '蜀关兴'] },
    { id: 'shu_s_2', name: '沙摩柯', faction: 'shu', pity: 'small', order: 2, aliases: ['蜀沙摩柯'] },
    { id: 'shu_s_3', name: '灵帝', faction: 'shu', pity: 'small', order: 3, aliases: ['汉灵帝'] },
    { id: 'shu_s_4', name: '诸葛亮', faction: 'shu', pity: 'small', order: 4, aliases: ['蜀诸葛亮', '步诸葛'] },
    { id: 'shu_s_5', name: 'XP刘表', faction: 'shu', pity: 'small', order: 5, aliases: ['刘表', 'xp刘表', '汉刘表'] },
    { id: 'shu_s_6', name: '朱儁', faction: 'shu', pity: 'small', order: 6, aliases: ['汉朱儁', '朱俊', '朱隽'] },
    { id: 'shu_s_7', name: '袁绍', faction: 'shu', pity: 'small', order: 7, aliases: ['汉袁绍', '蜀袁绍'] },
    { id: 'shu_s_8', name: '潘凤', faction: 'shu', pity: 'small', order: 8, aliases: ['汉潘凤'] },
    { id: 'shu_s_9', name: '卢植', faction: 'shu', pity: 'small', order: 9, aliases: ['汉卢植'] },
    { id: 'shu_s_10', name: '张姬', faction: 'shu', pity: 'small', order: 10, aliases: ['蜀张姬'] },
    { id: 'shu_s_11', name: '姜维', faction: 'shu', pity: 'small', order: 11, aliases: ['蜀姜维'] },
    { id: 'shu_s_12', name: '王允', faction: 'shu', pity: 'small', order: 12, aliases: ['汉王允'] },
    { id: 'shu_s_13', name: '和太后', faction: 'shu', pity: 'small', order: 13, aliases: ['何太后', '汉何太后', '汉和太后'] },
    { id: 'shu_s_14', name: '汉貂蝉', faction: 'shu', pity: 'small', order: 14, aliases: ['貂蝉汉'] },
    { id: 'shu_s_15', name: '蔡文姬', faction: 'shu', pity: 'small', order: 15, aliases: ['汉蔡文姬'] },
    { id: 'shu_s_16', name: '周仓', faction: 'shu', pity: 'small', order: 16, aliases: ['蜀周仓'] },

    // ==================== 蜀汉 · 大保底 (27 位) ====================
    { id: 'shu_b_1', name: '赵云', faction: 'shu', pity: 'big', order: 1, aliases: ['蜀赵云'] },
    { id: 'shu_b_2', name: '刘备', faction: 'shu', pity: 'big', order: 2, aliases: ['蜀刘备'] },
    { id: 'shu_b_3', name: 'XP荀彧', faction: 'shu', pity: 'big', order: 3, aliases: ['xp荀彧', '汉荀彧', '蜀荀彧'] },
    { id: 'shu_b_4', name: '汉吕布', faction: 'shu', pity: 'big', order: 4, aliases: ['吕布汉', '吕布'] },
    { id: 'shu_b_5', name: 'XP黄忠', faction: 'shu', pity: 'big', order: 5, aliases: ['xp黄忠'] },
    { id: 'shu_b_6', name: 'XP蒋琬', faction: 'shu', pity: 'big', order: 6, aliases: ['蒋琬', 'xp蒋琬', '蒋碗'] },
    { id: 'shu_b_7', name: '陈到', faction: 'shu', pity: 'big', order: 7, aliases: ['蜀陈到'] },
    { id: 'shu_b_8', name: '魏延', faction: 'shu', pity: 'big', order: 8, aliases: ['蜀魏延'] },
    { id: 'shu_b_9', name: '黄忠', faction: 'shu', pity: 'big', order: 9, aliases: ['蜀黄忠'] },
    { id: 'shu_b_10', name: '关银屏', faction: 'shu', pity: 'big', order: 10, aliases: ['蜀关银屏', '关妹'] },
    { id: 'shu_b_11', name: 'XP姜维', faction: 'shu', pity: 'big', order: 11, aliases: ['xp姜维'] },
    { id: 'shu_b_12', name: 'XP马谡', faction: 'shu', pity: 'big', order: 12, aliases: ['马谡', 'xp马谡'] },
    { id: 'shu_b_13', name: '严颜', faction: 'shu', pity: 'big', order: 13, aliases: ['蜀严颜'] },
    { id: 'shu_b_14', name: '马岱', faction: 'shu', pity: 'big', order: 14, aliases: ['蜀马岱'] },
    { id: 'shu_b_15', name: '法正', faction: 'shu', pity: 'big', order: 15, aliases: ['蜀法正'] },
    { id: 'shu_b_16', name: 'SP徐庶', faction: 'shu', pity: 'big', order: 16, aliases: ['徐庶', 'sp徐庶', '蜀徐庶'] },
    { id: 'shu_b_17', name: '关羽', faction: 'shu', pity: 'big', order: 17, aliases: ['蜀关羽'] },
    { id: 'shu_b_18', name: '张飞', faction: 'shu', pity: 'big', order: 18, aliases: ['蜀张飞'] },
    { id: 'shu_b_19', name: '汉孙坚', faction: 'shu', pity: 'big', order: 19, aliases: ['孙坚汉'] },
    { id: 'shu_b_20', name: '张机', faction: 'shu', pity: 'big', order: 20, aliases: ['汉张机'] },
    { id: 'shu_b_21', name: '皇甫嵩', faction: 'shu', pity: 'big', order: 21, aliases: ['汉皇甫嵩', '皇埔嵩'] },
    { id: 'shu_b_22', name: '马良', faction: 'shu', pity: 'big', order: 22, aliases: ['蜀马良'] },
    { id: 'shu_b_23', name: '刘禅', faction: 'shu', pity: 'big', order: 23, aliases: ['蜀刘禅', '阿斗'] },
    { id: 'shu_b_24', name: '黄月英', faction: 'shu', pity: 'big', order: 24, aliases: ['蜀黄月英', '月英'] },
    { id: 'shu_b_25', name: '马云禄', faction: 'shu', pity: 'big', order: 25, aliases: ['蜀马云禄'] },
    { id: 'shu_b_26', name: '汉曹操', faction: 'shu', pity: 'big', order: 26, aliases: ['曹操汉'] },
    { id: 'shu_b_27', name: '汉献帝', faction: 'shu', pity: 'big', order: 27, aliases: ['献帝'] },

    // ==================== 魏晋 · 小保底 (13 位) ====================
    { id: 'wei_s_1', name: '曹仁', faction: 'wei', pity: 'small', order: 1, aliases: ['魏曹仁'] },
    { id: 'wei_s_2', name: '邓艾', faction: 'wei', pity: 'small', order: 2, aliases: ['魏邓艾'] },
    { id: 'wei_s_3', name: '夏侯惇', faction: 'wei', pity: 'small', order: 3, aliases: ['魏夏侯惇'] },
    { id: 'wei_s_4', name: '夏侯渊', faction: 'wei', pity: 'small', order: 4, aliases: ['魏夏侯渊'] },
    { id: 'wei_s_5', name: '魏关羽', faction: 'wei', pity: 'small', order: 5, aliases: ['关羽魏'] },
    { id: 'wei_s_6', name: '荀彧', faction: 'wei', pity: 'small', order: 6, aliases: ['魏荀彧', '荀或'] },
    { id: 'wei_s_7', name: '卫瓘', faction: 'wei', pity: 'small', order: 7, aliases: ['晋卫瓘', '卫罐'] },
    { id: 'wei_s_8', name: '郭皇后', faction: 'wei', pity: 'small', order: 8, aliases: ['魏郭皇后', '郭嘉妻'] },
    { id: 'wei_s_9', name: '王朗', faction: 'wei', pity: 'small', order: 9, aliases: ['魏王朗'] },
    { id: 'wei_s_10', name: '张春华', faction: 'wei', pity: 'small', order: 10, aliases: ['魏张春华', '春华'] },
    { id: 'wei_s_11', name: '曹丕', faction: 'wei', pity: 'small', order: 11, aliases: ['魏曹丕'] },
    { id: 'wei_s_12', name: '王元姬', faction: 'wei', pity: 'small', order: 12, aliases: ['晋王元姬'] },
    { id: 'wei_s_13', name: '卞夫人', faction: 'wei', pity: 'small', order: 13, aliases: ['魏卞夫人', '卞氏'] },

    // ==================== 魏晋 · 大保底 (21 位) ====================
    { id: 'wei_b_1', name: '张辽', faction: 'wei', pity: 'big', order: 1, aliases: ['魏张辽'] },
    { id: 'wei_b_2', name: '曹操', faction: 'wei', pity: 'big', order: 2, aliases: ['魏曹操'] },
    { id: 'wei_b_3', name: '杜预', faction: 'wei', pity: 'big', order: 3, aliases: ['晋杜预'] },
    { id: 'wei_b_4', name: 'XP司马懿', faction: 'wei', pity: 'big', order: 4, aliases: ['xp司马懿'] },
    { id: 'wei_b_5', name: '司马炎', faction: 'wei', pity: 'big', order: 5, aliases: ['晋司马炎'] },
    { id: 'wei_b_6', name: '程昱', faction: 'wei', pity: 'big', order: 6, aliases: ['魏程昱'] },
    { id: 'wei_b_7', name: '魏贾诩', faction: 'wei', pity: 'big', order: 7, aliases: ['贾诩', '魏贾许'] },
    { id: 'wei_b_8', name: '于禁', faction: 'wei', pity: 'big', order: 8, aliases: ['魏于禁'] },
    { id: 'wei_b_9', name: '典韦', faction: 'wei', pity: 'big', order: 9, aliases: ['魏典韦'] },
    { id: 'wei_b_10', name: '乐进', faction: 'wei', pity: 'big', order: 10, aliases: ['魏乐进'] },
    { id: 'wei_b_11', name: '郝昭', faction: 'wei', pity: 'big', order: 11, aliases: ['魏郝昭'] },
    { id: 'wei_b_12', name: '司马懿', faction: 'wei', pity: 'big', order: 12, aliases: ['魏司马懿'] },
    { id: 'wei_b_13', name: '曹彰', faction: 'wei', pity: 'big', order: 13, aliases: ['魏曹彰'] },
    { id: 'wei_b_14', name: '徐晃', faction: 'wei', pity: 'big', order: 14, aliases: ['魏徐晃'] },
    { id: 'wei_b_15', name: '羊祜', faction: 'wei', pity: 'big', order: 15, aliases: ['晋羊祜', '羊沽'] },
    { id: 'wei_b_16', name: '文鸯', faction: 'wei', pity: 'big', order: 16, aliases: ['晋文鸯'] },
    { id: 'wei_b_17', name: '司马昭', faction: 'wei', pity: 'big', order: 17, aliases: ['晋司马昭'] },
    { id: 'wei_b_18', name: '司马师', faction: 'wei', pity: 'big', order: 18, aliases: ['晋司马师'] },
    { id: 'wei_b_19', name: '曹植', faction: 'wei', pity: 'big', order: 19, aliases: ['魏曹植'] },
    { id: 'wei_b_20', name: '贾充', faction: 'wei', pity: 'big', order: 20, aliases: ['晋贾充'] },
    { id: 'wei_b_21', name: '许褚', faction: 'wei', pity: 'big', order: 21, aliases: ['魏许褚'] },

    // ==================== 东吴 · 小保底 (12 位) ====================
    { id: 'wu_s_1', name: '大小乔', faction: 'wu', pity: 'small', order: 1, aliases: ['吴大小乔'] },
    { id: 'wu_s_2', name: '孙鲁班', faction: 'wu', pity: 'small', order: 2, aliases: ['吴孙鲁班'] },
    { id: 'wu_s_3', name: '张昭', faction: 'wu', pity: 'small', order: 3, aliases: ['吴张昭'] },
    { id: 'wu_s_4', name: '凌统', faction: 'wu', pity: 'small', order: 4, aliases: ['吴凌统'] },
    { id: 'wu_s_5', name: '周瑜', faction: 'wu', pity: 'small', order: 5, aliases: ['吴周瑜'] },
    { id: 'wu_s_6', name: '诸葛恪', faction: 'wu', pity: 'small', order: 6, aliases: ['吴诸葛恪'] },
    { id: 'wu_s_7', name: '程普', faction: 'wu', pity: 'small', order: 7, aliases: ['吴程普'] },
    { id: 'wu_s_8', name: '甘宁', faction: 'wu', pity: 'small', order: 8, aliases: ['吴甘宁'] },
    { id: 'wu_s_9', name: '太史慈', faction: 'wu', pity: 'small', order: 9, aliases: ['吴太史慈'] },
    { id: 'wu_s_10', name: '孙尚香', faction: 'wu', pity: 'small', order: 10, aliases: ['吴孙尚香', '香香'] },
    { id: 'wu_s_11', name: '周姬', faction: 'wu', pity: 'small', order: 11, aliases: ['吴周姬'] },
    { id: 'wu_s_12', name: '孙坚', faction: 'wu', pity: 'small', order: 12, aliases: ['吴孙坚'] },

    // ==================== 东吴 · 大保底 (14 位) ====================
    { id: 'wu_b_1', name: 'XP孙权', faction: 'wu', pity: 'big', order: 1, aliases: ['xp孙权'] },
    { id: 'wu_b_2', name: '吕蒙', faction: 'wu', pity: 'big', order: 2, aliases: ['吴吕蒙'] },
    { id: 'wu_b_3', name: 'XP周瑜', faction: 'wu', pity: 'big', order: 3, aliases: ['xp周瑜'] },
    { id: 'wu_b_4', name: 'XP陆逊', faction: 'wu', pity: 'big', order: 4, aliases: ['陆逊', 'xp陆逊', '吴陆逊'] },
    { id: 'wu_b_5', name: '蒋钦', faction: 'wu', pity: 'big', order: 5, aliases: ['吴蒋钦'] },
    { id: 'wu_b_6', name: '孙权', faction: 'wu', pity: 'big', order: 6, aliases: ['吴孙权'] },
    { id: 'wu_b_7', name: '黄盖', faction: 'wu', pity: 'big', order: 7, aliases: ['吴黄盖'] },
    { id: 'wu_b_8', name: '丁奉', faction: 'wu', pity: 'big', order: 8, aliases: ['吴丁奉'] },
    { id: 'wu_b_9', name: '鲁肃', faction: 'wu', pity: 'big', order: 9, aliases: ['吴鲁肃'] },
    { id: 'wu_b_10', name: '周泰', faction: 'wu', pity: 'big', order: 10, aliases: ['吴周泰'] },
    { id: 'wu_b_11', name: '陆抗', faction: 'wu', pity: 'big', order: 11, aliases: ['吴陆抗'] },
    { id: 'wu_b_12', name: '孙策', faction: 'wu', pity: 'big', order: 12, aliases: ['吴孙策'] },
    { id: 'wu_b_13', name: '小乔', faction: 'wu', pity: 'big', order: 13, aliases: ['吴小乔'] },
    { id: 'wu_b_14', name: '大乔', faction: 'wu', pity: 'big', order: 14, aliases: ['吴大乔'] },
  ];

  /**
   * 初始历史记录（完整还原自用户提供的备忘录截图）
   */
  const INITIAL_MEMO_TEXT = [
    '鲁肃，乐进，吕姬，卢植，乐进',
    '10月21:木鹿大王',
    '10月22号周年庆包 卫瓘 蒋钦 张机',
    '10月25:张梁',
    '10月31:徐晃',
    '11月7号:周瑜',
    '11月13号征服卡包: 2个羊沽2个刘表1周仓',
    '11月18:郭皇后',
    '11月28:小乔（大保底）',
    '12月7号:魏关羽（大保底）',
    '12月16号:魏夏侯渊',
    '12月17号:吴孙坚，金币',
    '12月22号:卫瓘【活动卡包】',
    '12月26号:吕蒙',
    '12月29号:汉貂蝉',
  ].join('\n');

  const api = { FACTIONS, DEFAULT_HEROES, INITIAL_MEMO_TEXT };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.STZB_DATA = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
