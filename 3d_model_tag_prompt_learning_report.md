# 3D_model 语境下 TAG 语义学习报告

生成时间：2026-06-10 09:55（Asia/Shanghai）

## 1. 当前 APP 规则理解

当前 APP 的核心不是“给 tag 加形容词”，而是一个 3D 资产语义编译器：

1. 输入原始 tag。
2. 标准化为小写、去连接符、去多余空格。
3. 判断是否为 IP / 固定身份资产。
4. 根据词汇命中，把 tag 归入一个 3D 资产族。
5. 锁定唯一身份。
6. 建立 identity contract：必备可识别部件、不可变几何、允许变化范围、表面材质、禁止漂移边界。
7. 用多维变化轴生成 prompt 批次。
8. 通过 forbidden terms、背景隔离、重复变化检查过滤漂移 prompt。

因此，后续规则应继续坚持一个原则：先判断“这个词在 3D_model 搜索语境下通常被期待看到什么实体”，再决定如何补充 prompt，而不是先决定风格。

## 2. 最核心分类规则

### A. 固定身份类：IP_ASSET

语义：商标、角色名、系列型号、明显专有名词、品牌化对象。

搜索预期：用户通常期待看到“该固定身份的可识别参考图”，重点是轮廓、配色、标志性部件，而不是随机同类物。

Prompt 补充规则：

- 加入高分辨率角色 / 参考图 / image-to-3D source 标记。
- 保持 identity markers visible。
- 禁止 crowd、battle scene、landscape、heavy occlusion。
- 允许变化：视角、轻微材质处理、参考姿态、收藏模型化程度。
- 不允许变化：换服装、换物种、换主体类型、强剧情场景。

### B. 主题集合类：THEMATIC_ASSET_SET

语义：animation、cartoon、fantasy、sci-fi、cyberpunk、steampunk、horror、medieval、space 等更像“主题 / 世界观”的词。

搜索预期：不是把主题词本身做成物体，而是预期看到一组符合主题的具体资产，例如角色、道具、生物、车辆、建筑模块、小场景套件。

Prompt 补充规则：

- 必须先派生 concrete asset identity。
- 例如：themed hero character、creature companion、handheld prop、vehicle asset、facade module、miniature scene kit。
- 提示词应包含 theme-consistent visual language。
- 禁止：abstract theme word modeled as a box、generic cube、crowded environment、multi-scene narrative。

多样性来源：

- 派生资产族变化：角色 / 生物 / 道具 / 建筑 / 车辆 / 小场景。
- 主题语言变化：动画手绘、干净卡通、幻想装饰、科幻模块化。
- 结构变化：轮廓、比例、布局、材质、视角。

### C. 解剖部件类：ANATOMICAL_COMPONENT

语义：eye、ocular、organ、bone、skull、tooth、heart、brain、horn、claw、fang、wing、ear、tail、tongue、muscle、nerve。

搜索预期：孤立的解剖组件或教学模型，不是完整生物，也不是带表情的角色头。

Prompt 补充规则：

- standalone anatomical part。
- visible component boundary。
- biological tissue / keratin / enamel / membrane / cartilage 等材质。
- medical specimen、teaching model、sectioned study asset 可作为安全补充。
- 禁止：whole creature、full head、face、torso、limbs、animal pose、age stage、emotion、behavior。

多样性来源：

- 几何：rounded mass、elongated form、compact specimen、asymmetric contour。
- 表面：vascular detail、moist tissue、matte preserved specimen、striated detail。
- 构造：cut boundary、short stump、layered membrane、transparent dome。

### D. 表面 / 纤维模块类：SURFACE_OR_FIBER_MODULE

语义：hair、fur、fiber、braid、dreadlock、strand、feather、scale、skin、mane、beard、mustache。

搜索预期：可拆卸的表面或纤维资产模块，不包含宿主头、脸、身体。

Prompt 补充规则：

- rootless modular edge。
- strand grouping / sheet structure / boundary。
- natural fiber、synthetic fiber、keratin-like fiber、textile-like strand。
- 禁止：head、face、eyes、body、standing、smiling。

多样性来源：

- 长短：long hanging、short dense、wide curtain、coiled cluster。
- 密度：fine individual strands、grouped locks、coarse clumps。
- 构造：braided、tied band、loose tapered ends、layered cascade。
- 材质：matte、satin sheen、subtle gloss、color banding。

### E. 可穿戴 / 配件类：APPAREL_OR_ACCESSORY

语义：hat、cap、helmet、shoe、boot、glove、bag、backpack、belt、mask、goggles、scarf、cloak、jacket、armor。

搜索预期：单独的可穿戴资产，通常不需要人体模型。

Prompt 补充规则：

- wearable asset body。
- clear opening or contact region。
- wearable scale and construction。
- fabric、leather、plastic、metal trim、stitching、panel seams。
- 禁止：full person、face、animal body、engine、weapon conversion。

多样性来源：

- 类型语义：classic、sport-style、fantasy adventurer、sci-fi utility、armored protective、minimal modern。
- 构造：strap、brim、shell、panel、sole、clasp、fabric volume。
- 表面：stitched seam、woven grain、matte leather、edge wear。

### F. 武器 / 工具类：WEAPON_OR_TOOL

语义：sword、blade、knife、axe、hammer、wrench、spear、bow、shield、drill、saw、staff。

搜索预期：有握持区和工作端的可用物体，不是角色挥舞动作图。

Prompt 补充规则：

- handled or functional object body。
- working end + grip/control region。
- clear usable silhouette。
- metal、wood、rubber、leather wrap。
- 禁止：animal anatomy、face、full character、unattached flames、magic wings。

多样性来源：

- 工作端：long narrow、broad heavy、curved edge、compact utility。
- 连接：guarded junction、fastening pins、tapered end cap。
- 材质：polished metal、dark oxide、wood grain、wrapped grip、light wear。

### G. 机械部件类：MECHANICAL_COMPONENT

语义：gear、bearing、valve、pipe、bolt、nut、screw、engine、motor、joint、hinge、nozzle、seal、connector、wheel。

搜索预期：硬表面工业零件，有接口、孔洞、法兰、边缘倒角、连接点。

Prompt 补充规则：

- functional mechanical body。
- hard-surface edges。
- connection points / interface geometry。
- machined steel、cast aluminum、rubber seal、ceramic insert。
- 禁止：fur、skin、creature limb、magic aura、wings、character face。

多样性来源：

- 形体：cylindrical、plate-like、ring-shaped、bracket、stepped concentric。
- 接口：even holes、socket、side tabs、ribs、connector port。
- 表面：brushed metal、matte coating、oxidation、machining rings。

### H. 生物整体类：WHOLE_CREATURE

语义：animal、dog、cat、bird、fish、insect、reptile、creature、dragon、horse、wolf、lion、bear。

搜索预期：完整生物资产，头身关系、肢体、尾巴、物种轮廓完整。

Prompt 补充规则：

- complete body。
- head-to-body relationship。
- limbs or locomotion structures。
- species-level silhouette anchors。
- 可用 neutral standing、calm seated、balanced side-view。
- 禁止：工具化、机械替换、额外肢体、跨物种漂移。

多样性来源：

- 体型：lean、fuller torso、longer neck ratio、compact balanced。
- 表面：coat pattern、scale、feather、mottled markings。
- 姿态：standing、seated、slow walking、side-view。

### I. 角色实体类：CHARACTER_ENTITY

语义：character、hero、villain、warrior、mage、robot、android、mascot、person、human、soldier，或 IP 路由后的固定身份。

搜索预期：完整角色或半身参考，标志性轮廓、服装、颜色块、身份标记清晰。

Prompt 补充规则：

- neutral reference character。
- full-body or bust according to intent。
- signature costume/body markers。
- fixed identity color blocks。
- 禁止：crowd scene、battle scene、identity-changing outfit、heavy occlusion。

多样性来源：

- 视角：front、three-quarter、side-biased reference。
- 姿态：arms relaxed、balanced standing、simple display pose。
- 材质：cloth、armor-like accessory、painted collectible、smooth stylized surface。

### J. 建筑构件类：ARCHITECTURAL_ELEMENT

语义：wall、door、window、column、pillar、arch、roof、stair、railing、tile、brick、facade、beam、floor。

搜索预期：可复用建筑 kit piece，不是完整街景、房间或风景。

Prompt 补充规则：

- standalone building component。
- load-bearing / enclosure-readable geometry。
- clear edges and construction layers。
- stone、concrete、brick、plaster、metal、glass、wood。
- 禁止：landscape、room scene、people、vehicles、full building environment。

多样性来源：

- 轮廓：thick block、slender vertical、arched opening、layered trim。
- 表面：weathered stone、painted plaster、clean concrete、masonry pattern。
- 构造：panel divisions、raised trim、beveled edges、stacked modular layers。

### K. 材质样本类：MATERIAL_SAMPLE

语义：stone、crystal、metal、wood、glass、fabric、rubber、clay、marble、granite、sand、liquid、foam。

搜索预期：单一材质块、样本、切面、碎块、抛光展示件，而不是由该材质做成的完整道具。

Prompt 补充规则：

- single material body。
- clear sample boundary。
- material-specific grain / translucency / reflectivity / inclusions。
- cut sample、rough chunk、polished nugget、layered cross-section。
- 禁止：character、animal、tool transformation、environment scene。

多样性来源：

- 形体：cut block、broken chunk、thin slab、rounded nugget。
- 表面：grain lines、cloudy inclusions、polished face、rough fractured edge。
- 材质行为：translucent、metallic、fibrous、glossy、matte。

### L. 装饰物类：DECORATIVE_OBJECT

语义：statue、vase、ornament、lamp、toy、figurine、mask、ring、amulet、jewel、chair、table、bottle、cup。

搜索预期：完整独立装饰 / 陈列对象，轮廓清楚，有底座或稳定支撑。

Prompt 补充规则：

- complete standalone decorative body。
- clear silhouette。
- base or stable support if needed。
- ceramic、glass、metal、resin、stone、painted surface。
- 禁止：full scenery、creature body、unrelated machine parts、narrative props。

多样性来源：

- 形体：tall narrow、wide rounded、low compact、stepped ornamental。
- 装饰：engraving、painted pattern、raised rim、decorative band。
- 表面：glossy ceramic、matte stone、polished metal、edge wear。

### M. 通用完整物体类：WHOLE_OBJECT

语义：无法强命中其他类别，但仍可作为完整独立 3D 资产的普通物体。

搜索预期：单一中心物体，轮廓清楚，功能部件关系合理。

Prompt 补充规则：

- complete standalone object body。
- clear outer silhouette。
- recognizable functional parts。
- material and finish match locked identity。
- 禁止：无关生物解剖、角色变形、行为动作、剧情场景。

多样性来源：

- 轮廓：rectangular、rounded、wide base、slender vertical、stepped block。
- 构造：visible seams、base/main body、cutouts、raised border。
- 表面：matte finish、surface grain、edge wear、color separation。

## 3. Prompt 生成统一模板

建议所有类别最终都遵循以下语义顺序：

1. 资产边界：A standalone 3D asset of / from ...
2. 锁定身份：locked identity / collection asset identity / theme-derived identity。
3. 可识别锚点：Identity anchors。
4. 形体计划：Shape plan。
5. 比例计划：Proportion plan。
6. 部件布局：Part layout。
7. 构造方式：Construction。
8. 表面与材质：Surface and material。
9. 呈现方式：Presentation。
10. 使用意图：Use intent。
11. 负面边界：exclude unsupported attachments, behaviors, cross-category additions。
12. 背景：isolated on clean, solid, shadowless light gray background, single object focus, no scenery。

这个顺序的优点是：先保护主体，再制造变化；先说明是什么，再说明长什么样。

## 4. 词汇分类的优先级规则

当一个 tag 同时可能属于多个类别，应按以下优先级判断：

1. 明显 IP / 专有名词优先进入 IP_ASSET。
2. 明显主题词进入 THEMATIC_ASSET_SET，但必须派生具体资产。
3. 明显身体局部优先 ANATOMICAL_COMPONENT，而不是 WHOLE_CREATURE。
4. hair / fur / scale / feather 这类覆盖物优先 SURFACE_OR_FIBER_MODULE，而不是 creature。
5. gear / valve / connector 这类工程词优先 MECHANICAL_COMPONENT。
6. hat / helmet / mask 这类如果语境是穿戴，优先 APPAREL_OR_ACCESSORY；如果是装饰面具，可作为 DECORATIVE_OBJECT 的二义候选。
7. stone / glass / wood 等材料词单独出现时优先 MATERIAL_SAMPLE；若与 object 组合，如 wooden chair，则 object 是主体、wood 是材质。
8. dragon / wolf / cat 等完整物种优先 WHOLE_CREATURE；dragon horn 则 horn 是主体，进入 ANATOMICAL_COMPONENT。
9. 其他可独立成物的名词进入 WHOLE_OBJECT。

## 5. 多样性规则：什么可以变，什么不能变

有效多样性不是换同义词，而是改变图像结构，同时不改变 tag 的语义主体。

低风险变化：

- presentation_orientation_axis：正面、三分之二侧面、侧面、俯视。
- surface_identity_axis：磨损、纹理密度、光泽、颜色分区。
- material_axis：同类别内合理材质变化。
- style_intensity_axis：realistic、lightly stylized、collectible、hand-painted。

中风险变化：

- macro_silhouette_axis：大轮廓变化，但不能离开资产族。
- proportion_axis：比例变化，但不能破坏功能或物种识别。
- construction_axis：拼接、分层、接口、部件连接方式。
- part_layout_axis：部件位置变化，但不能改变主体类型。

高风险或应禁止：

- 把局部变整体，例如 eye 变 full face。
- 把材料变道具，例如 crystal 变 crystal sword。
- 把主题词变抽象盒子。
- 把工具变角色或生物。
- 把建筑构件变完整场景。
- 用动作、年龄、情绪污染非生物整体类 tag。

## 6. 后续可补强的规则建议

1. 建立“主体词 + 修饰词”解析：例如 `crystal dragon horn` 应识别主体 horn，crystal 是材质，dragon 是来源风格 / 生物语义，不应锁成 whole dragon。
2. 增加中文 tag 词库：眼睛、头发、盔甲、齿轮、石头、窗户、龙、角色、雕像等需要映射到现有资产族。
3. 增加二义词 disambiguation：mask、cap、ring、scale、seal、joint 等词需要根据上下文区分穿戴、装饰、机械、生物表面。
4. 增加“不可生成完整宿主”规则：所有 component / fiber / material sample 类都应显式禁止 host body、scene、character。
5. 把 collectionFamilyTemplates 和 diversityAxisLibrary 外置为 JSON，方便后续学习扩充，不必改 JS 主逻辑。
6. 检查当前 `detectRouteTag` 中商标符号和大小写正则疑似有编码损坏，应修复后再依赖 IP 判断。

## 7. 最终结论

在 3D_model 语境下，TAG 的本质不是普通关键词，而是“预期 3D 资产身份”。分类规则必须回答三个问题：

1. 这个词在搜索时最可能代表完整资产、局部组件、材料样本、主题集合，还是固定 IP？
2. 为了让图像适合 image-to-3D，需要补充哪些身份锚点、部件边界、材质和隔离背景？
3. 哪些变化轴能增加真实图像差异，但不会改变主体语义？

当前 APP 已经有正确方向：identity lock + contract + diversity axes + drift validation。下一阶段的重点应是扩大词库、处理复合 tag 和二义词，并把分类与变化轴配置化。
