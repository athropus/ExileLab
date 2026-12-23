-- All modifications use PoB's own mutable build objects, in one isolated process.
local M={}
local function scalar(o)
  local r={}
  for k,v in pairs(o or {}) do
    if type(v)=="number" and v==v and v~=math.huge and v~=-math.huge or type(v)=="boolean" or type(v)=="string" then r[k]=v end
  end
  return r
end
local function unsupported(item)
  local r={}
  for _,list in ipairs({item.explicitModLines or {},item.implicitModLines or {},item.runeModLines or {},item.enchantModLines or {}}) do
    for _,l in ipairs(list) do if l.extra or l.unsupported then r[#r+1]=l.line end end
  end
  return r
end
function M.apply(req,build,passives)
  local tab=build.calcsTab
  local result={baseline=scalar(tab.mainOutput),equipment={},gems={},warnings={}}
  result.characterLevelBefore=build.characterLevel
  if req.characterLevel then
    build.characterLevel=req.characterLevel
    build.characterLevelAutoMode=false
    build.controls.characterLevel:SetText(build.characterLevel)
    build.controls.levelScalingButton.label="Manual"
    wipeGlobalCache();build.configTab:BuildModList();tab:BuildOutput()
  end
  result.characterLevelAfter=build.characterLevel
  local itemTab=build.itemsTab
  if req.passive then result.passive=passives.run(req.passive,build) end
  local slots={}
  for name,slot in pairs(itemTab.slots) do slots[name]=slot.selItemId end
  local expected={}
  for _,change in ipairs(req.equipment or {}) do
    local slot=assert(itemTab.slots[change.slot],"Equipment slot missing")
    assert(not slot.inactive,"Equipment slot inactive: "..change.slot)
    local item=new("Item"):Item(change.item)
    assert(item.base and item.baseName,"Unknown item base")
    assert(itemTab:IsItemValidForSlot(item,change.slot),"Item incompatible with selected slot")
    itemTab:AddItem(item,true)
    slot:SetSelItemId(item.id)
    expected[change.slot]=item.id
    local bad=unsupported(item)
    result.equipment[#result.equipment+1]={slot=change.slot,name=item.name,baseName=item.baseName,requirements=item.requirements,unsupported=bad}
    if #bad>0 then result.warnings[#result.warnings+1]="Modificadores sem suporte completo: "..item.name end
    if (item.requirements.level or 0)>build.characterLevel then result.warnings[#result.warnings+1]="Nível insuficiente para "..item.name end
  end
  itemTab:PopulateSlots()
  itemTab:UpdateSockets()
  local skillTab=build.skillsTab
  for _,change in ipairs(req.gems or {}) do
    local g=assert(skillTab.socketGroupList[change.group],"Unknown gem group")
    assert(not g.source,"Generated skill groups cannot be edited")
    local gem=assert(g.gemList[change.index],"Unknown gem index")
    assert(gem.gemData and not gem.triggered,"Only normal socketed gems are editable")
    local old={name=gem.nameSpec,level=gem.level,quality=gem.quality,enabled=gem.enabled,gemId=gem.gemId}
    if change.gemId then
      local data=assert(build.data.gems[change.gemId],"Unknown native gem ID")
      assert(gem.gemData.grantedEffect.support and data.grantedEffect.support,"Only a support may replace a support")
      gem.gemId=change.gemId;gem.skillId=nil;gem.gemData=nil;gem.grantedEffect=nil;gem.nameSpec=data.name
    end
    if change.level~=nil then gem.level=change.level end
    if change.quality~=nil then gem.quality=change.quality end
    if change.enabled~=nil then gem.enabled=change.enabled end
    skillTab:ProcessSocketGroup(g)
    assert(gem.gemData and not gem.errMsg,"Gem not recognized")
    assert(not change.level or gem.level==change.level,"Gem level was clamped by PoB")
    assert(not change.quality or gem.quality==change.quality,"Gem quality was clamped by PoB")
    assert(not change.gemId or gem.gemId==change.gemId,"Gem replacement was rejected")
    local new={name=gem.nameSpec,level=gem.level,quality=gem.quality,enabled=gem.enabled,gemId=gem.gemId,reqLevel=gem.reqLevel}
    result.gems[#result.gems+1]={group=change.group,index=change.index,before=old,after=new}
    if gem.enabled and (gem.reqLevel or 0)>build.characterLevel then result.warnings[#result.warnings+1]="Nível insuficiente para "..gem.nameSpec end
  end
  wipeGlobalCache();build.configTab:BuildModList();tab:BuildOutput()
  for name,id in pairs(expected) do assert(itemTab.slots[name].selItemId==id,"Equipment change was rejected: "..name) end
  for name,id in pairs(slots) do
    if not expected[name] and itemTab.slots[name].selItemId~=id then
      result.warnings[#result.warnings+1]="PoB alterou automaticamente a posição "..name
    end
  end
  result.after=scalar(tab.mainOutput)
  return result
end
function M.finish(result,build)
  result.after=scalar(build.calcsTab.mainOutput)
  local o=result.after
  for _,k in ipairs({"Str","Dex","Int"}) do
    if type(o[k])=="number" and type(o["Req"..k])=="number" and o[k]<o["Req"..k] then result.warnings[#result.warnings+1]="Atributo insuficiente: "..k end
  end
  if (o.SpiritUnreserved or 0)<0 then result.warnings[#result.warnings+1]="Reserva de Spirit excedida" end
  if (o.ManaUnreserved or 0)<0 then result.warnings[#result.warnings+1]="Reserva de mana excedida" end
  for _,name in ipairs({"Fire","Cold","Lightning"}) do if type(o[name.."Resist"])=="number" and o[name.."Resist"]<75 then result.warnings[#result.warnings+1]="Resistência abaixo de 75%: "..name end end
  return result
end
return M
