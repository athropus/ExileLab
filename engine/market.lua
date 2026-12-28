-- Read-only counterfactuals for the structured market. The engine (including
-- class restrictions and stat conversions) is the same version as the lab.
local M = {}
local keys = [[TotalDPS CombinedDPS AverageDamage Speed HitSpeed HitChance CritChance CritMultiplier
  FreezeBuildupAvg ElectrocuteBuildupAvg ShockChance CurrentShock CurrentChill IgniteDPS
  PoisonDPS TotalDotDPS Life EnergyShield TotalEHP Evasion Armour Mana ManaUnreserved
  ManaRegenRecovery ManaLeechRateTotal ManaOnHitRate ManaPerSecondCost ManaCost
  Spirit SpiritUnreserved SpiritReserved Str Dex Int ReqStr ReqDex ReqInt FireResist
  ColdResist LightningResist ChaosResist FireResistMax ColdResistMax LightningResistMax
  ChaosResistMax PhysicalMaximumHitTaken EffectiveMovementSpeedMod MovementSpeedMod]]

local function metrics(env)
  local out, result = env.player.output, {}
  for key in keys:gmatch("%S+") do
    local n = out[key]
    if type(n) == "number" and n == n and math.abs(n) < math.huge then result[key] = n end
  end
  local skill = env.player.mainSkill
  result.SkillLevel = skill.activeEffect.level
  return result
end

-- PoB tracks gem, aggregate support and item requirements separately. Use
-- its actual global multipliers and exception flags. Do not edit gem levels.
local function problems(env, level, gap)
  local db, o, messages, seen = env.player.modDB, env.player.output, {}, {}
  local function add(s)
    if not seen[s] then messages[#messages+1] = s; seen[s] = true end
  end
  local highest = math.max(o.Str or 0, o.Dex or 0, o.Int or 0)
  local substitute = db:Flag(nil,"GemAttributeRequirementsSatisfiedByHighestAttribute")
  local strMelee = db:Flag(nil,"StrengthSatisfiesMeleeWeaponsAndSkills")
  local ignore = db:Flag(nil,"IgnoreAttributeRequirements")
  for _,req in ipairs(env.requirementsTable or {}) do
    local gem, item = req.sourceGem, req.sourceItem
    local weapon = item and item.base and item.base.weapon
    local info = weapon and env.data.weaponTypeInfo[item.base.type]
    local melee = (info and info.melee) or (gem and gem.gemData and gem.gemData.tags and gem.gemData.tags.melee)
    local label = (gem and gem.nameSpec) or (item and item.name) or req.source or "Requisito"
    if gap then
      gap.level=math.max(gap.level, (gem and gem.reqLevel or item and item.requirements and item.requirements.level or 0)-level)
    end
    if gem and (gem.reqLevel or 0) > level then add(label.." exige nível "..gem.reqLevel) end
    local mult = gem and o.GlobalGemAttributeRequirements or weapon and o.GlobalWeaponAttributeRequirements
      or item and o.GlobalItemAttributeRequirements or 1
    if not ignore then
      for _,attr in ipairs({"Str","Dex","Int"}) do
        local need = math.floor((req[attr] or 0) * mult)
        local have = gem and substitute and highest or o[attr] or 0
        if strMelee and melee then have = math.max(have, o.Str or 0) end
        if gap and need>have then gap[attr]=math.max(gap[attr] or 0,need-have) end
        if need > have then add(label.." exige "..need.." "..attr.." (disponível "..have..")") end
      end
    end
  end
  return messages
end

local function enabled(sk)
  local set = sk.activeEffect and sk.activeEffect.statSet
  return set and set.skillFlags and not set.skillFlags.disable
end

local function enabledSkills(env)
  local result = {}
  for _,sk in ipairs(env.player.activeSkillList or {}) do
    local ge = sk.activeEffect and sk.activeEffect.grantedEffect
    if ge and enabled(sk) then result[ge.id] = ge.name end
  end
  return result
end

local function uniqueModel(spec)
  -- The UI never supplies a made-up roll. Only native definitions with both
  -- the same title and base may be compared as hypothetical examples.
  local match
  for _,list in pairs(data.uniques) do
    for _,raw in pairs(list) do
      if type(raw) == "string" and raw:match("^%s*([^\r\n]+)") == spec.name then
        local item = new("Item"):Item(raw, "UNIQUE", true)
        if item.baseName ~= spec.baseType then
          itemLib.addRuneforgingBaseVariants(item)
          local selected
          local line=item.baseLines and item.baseLines[spec.baseType]
          for index,v in pairs(line and line.baseVariantList or {}) do
            if v then
              assert(not selected, "Base com múltiplas variantes. Confira os implícitos.")
              selected=index
            end
          end
          if selected then
            item.selectedBase=selected
            item:NormaliseVariantSelections()
            item:BuildAndParseRaw()
          else
            -- The native picker generates a single crafting step. For a second
            -- step only accept an unambiguous native path with identical implicits.
            local id
            for _,first in ipairs(data.runeforgingCrafts[item.baseName] or {}) do
              local one=data.itemBases[first.baseTypeId]
              for _,nextStep in ipairs(data.runeforgingCrafts[first.name] or {}) do
                local two=data.itemBases[nextStep.baseTypeId]
                if one and two and two.name==spec.baseType and one.implicit==item.base.implicit
                  and two.implicit==one.implicit and #(data.itemBasesByName[two.name] or {})==1 then
                  assert(not id, "Caminho de criação ambíguo.")
                  id=two.id
                end
              end
            end
            if id then
              local count=0
              local variant=raw:gsub("[^\r\n]+",function(value)
                if value==item.baseName then count=count+1;return spec.baseType end
                return value
              end)
              assert(count==1,"Base sem variante segura.")
              item=new("Item"):Item(variant,"UNIQUE",true)
              assert(item.base and item.base.id==id,"O motor resolveu outra variante.")
            end
          end
        end
        if item.baseName == spec.baseType then
          assert(not match, "Mais de um modelo do PoB2 corresponde a este único.")
          match = item
        end
      end
    end
  end
  return assert(match, "Versão do único ausente no PoB2.")
end

function M.compare(build, m)
  local tab, it = build.calcsTab, build.itemsTab
  local slot = assert(it.slots[m.slot], "Unknown market slot")
  local function calculate(override, bonus)
    -- Same unaccelerated path as Calcs.getMiscCalculator. Retain the
    -- environment to verify the selected effect, equipment and requirements.
    local env = tab.calcs.initEnv(build, "CALCULATOR", override)
    if bonus then
      for _,k in ipairs({"Str","Dex","Int"}) do
        if bonus[k] then env.player.modDB:NewMod(k,"BASE",bonus[k],"Custom") end
      end
    end
    env.triggerSourceCache = {}
    tab.calcs.perform(env)
    return env
  end
  local base = calculate({})
  local before = base.player.mainSkill
  local id = before.activeEffect.grantedEffect.id
  local skills = enabledSkills(base)
  local current = it.items[slot.selItemId]
  local result = {slot=m.slot, currentItem=current and current.name, level=build.characterLevel,
    baseline=metrics(base), baseIssues=problems(base,build.characterLevel), effectId=id,
    weaponSet=base.weaponSet, candidates={}}
  local position = m.slot:gsub(" Swap$", ""):gsub(" Set 3$", "")
  for i,source in ipairs(m.items or m.models) do
    local ok,c = pcall(function()
      assert(enabled(before), "A habilidade de referência está inativa.")
      assert(not slot.weaponSet or slot.weaponSet == base.weaponSet, "Conjunto de armas inativo para esta habilidade.")
      local item = m.models and uniqueModel(source) or new("Item"):Item(source)
      assert(item.base and item.baseName, "Base não reconhecida pelo PoB2.")
      assert(it:IsItemValidForSlot(item,m.slot), "O PoB2 recusou o item nesta posição.")
      local env = calculate({repSlotName=m.slot,repItem=item})
      local applied = env.player.itemList[position]
      assert(applied and applied.baseName == item.baseName and applied.name == item.name, "O PoB2 não equipou o item nesta posição.")
      local skill = env.player.mainSkill
      assert(env.weaponSet == base.weaponSet and skill.activeEffect.grantedEffect.id == id
        and skill.skillPart == before.skillPart and enabled(skill)
        and skill.activeEffect.statSet.index == before.activeEffect.statSet.index, "Troca alterou ou desativou a habilidade.")
      local gap = {level=math.max(0,(item.requirements.level or 0)-build.characterLevel)}
      local issues, active = problems(env,build.characterLevel,gap), enabledSkills(env)
      -- This is a fresh counterfactual per item. Level only unlocks requirements:
      -- no free passives, life, mana or XP. Attribute bonuses affect real stats.
      local projection
      if gap.Str or gap.Dex or gap.Int or gap.level>0 then
        projection={missing=gap,level=build.characterLevel+gap.level}
        local ok, projected=pcall(function()
          local trial=env
          local add, short = {}, gap
          -- Percentage penalties can leave a residual shortfall after a flat bonus.
          -- Recheck with the native rules, never accumulate bonuses across candidates.
          for pass=1,3 do
            if not (short.Str or short.Dex or short.Int) then break end
            for _,key in ipairs({"Str","Dex","Int"}) do
              if short[key] then add[key]=(add[key] or 0)+short[key] end
            end
            trial=calculate({repSlotName=m.slot,repItem=item},add)
            short={level=0}
            problems(trial,projection.level,short)
          end
          local main=trial.player.mainSkill
          assert(trial.weaponSet==base.weaponSet and main.activeEffect.grantedEffect.id==id and enabled(main)
            and main.skillPart==before.skillPart and main.activeEffect.statSet.index==before.activeEffect.statSet.index)
          local remaining=problems(trial,projection.level)
          assert(#remaining==0 and projection.level<=100)
          return metrics(trial)
        end)
        if ok then projection.output=projected end
      end
      for key,name in pairs(skills) do
        if not active[key] then issues[#issues+1]="Habilidade perdida: "..name end
      end
      local unsupported, inactiveBonded, lines = {}, {}, {}
      for _,kind in ipairs({"rune","enchant","implicit","explicit","classRequirement"}) do
        local mods = item[kind.."ModLines"] or {}
        lines[kind]=#mods
        for _,line in ipairs(mods) do
          if item:CheckModLineVariant(line) then
            -- Mirror Item:GetActiveModListForSlotNum in the pinned PoB2. An idol
            -- can enable other idols without enabling its own Bonded effects.
            local bondedActive = applied.activeBondedState=="all" or
              (applied.activeBondedState=="idol" and line.augmentType=="Idol" and not line.fromIdolUnlockSource)
            if kind=="rune" and line.bonded and line.augmentType and not bondedActive then
              inactiveBonded[#inactiveBonded+1]=line.line
            elseif line.extra or line.unsupported or line.disabled or kind=="classRequirement" then
              unsupported[#unsupported+1]=line.line or kind
            end
          end
        end
      end
      return {index=i,baseName=item.baseName,name=item.name,rarity=item.rarity,quality=item.quality,
        inactiveBonded=inactiveBonded,sanctified=item.sanctified or false,
        sockets=item.itemSocketCount,corrupted=item.corrupted or false,mirrored=item.mirrored or false,
        requirements={level=item.requirements.level or 0},issues=issues,unsupported=unsupported,
        projection=projection,lines=lines,output=metrics(env),model=m.models and item:BuildRaw() or nil}
    end)
    result.candidates[i]=ok and c or {index=i,error=tostring(c):gsub("^.-:%d+: ",""):sub(1,240)}
  end
  return result
end
return M
