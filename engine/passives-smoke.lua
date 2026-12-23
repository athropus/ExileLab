-- Deployment gate: synthetic empty build only, no player data.
local adapterPath=assert(arg[1])
-- PoB Main:Init treats arg[1] as an external build import link.
arg[1]=nil
local originalDofile=dofile
function dofile(path)
  local f=assert(io.open(path,"rb"));local source=f:read("*a");f:close()
  if source:sub(1,2)=="#@" then return assert(loadstring((source:gsub("^#@[^\n]*\n","")),"@"..path))() end
  return originalDofile(path)
end
dofile("HeadlessWrapper.lua")
assert(build and newBuild, __mainObject__.promptMsg or "Headless bootstrap failed")
newBuild()
assert(build.spec and build.calcsTab and build.calcsTab.mainOutput,"Synthetic build not initialized")
local adapter=dofile(adapterPath)
local catalogue=adapter.run({mode="catalog",budget=5},build)
assert(catalogue.points and #catalogue.candidates>0, "No real passive paths found")
local target
for _,n in ipairs(catalogue.candidates) do if n.inBudget and n.type=="Normal" and not n.attribute then target=n.id;break end end
assert(target,"No nearby normal passive")
local result=adapter.run({mode="evaluate",budget=5,target=target},build)
assert(result.netPoints>=1 and result.netPoints<=5 and result.target.id==target and result.after,"Native passive recalculation failed")
local catalogue2=adapter.run({mode="catalog",budget=5},build)
-- Exercise optional attribute switching when the synthetic route exposes an allocated attribute.
for _, n in ipairs(catalogue2.attributes or {}) do
  local choice
  for _, a in ipairs(n.options or {}) do if (a=="Strength" or a=="Dexterity" or a=="Intelligence") and a~=n.name then choice=a;break end end
  if choice then
    local change=adapter.run({mode="evaluate",budget=0,swaps={{id=n.id,attribute=choice}}},build)
    assert(change.netPoints==0 and #change.swaps==1,"Attribute swap did not preserve points")
    break
  end
end
print("ExileLab passive smoke test passed")
-- Validate combined native application on a disposable character.
local scenario=dofile(adapterPath:gsub("passives.lua$","scenario.lua"))
local beforeES=build.calcsTab.mainOutput.EnergyShield
local c=scenario.apply({equipment={{slot="Body Armour",item="Rarity: Rare\nTest Robe\nVile Robe\n--------\n+83 to maximum Energy Shield\n80% increased Energy Shield"}}},build,adapter)
assert(c.after.EnergyShield>beforeES and #c.equipment==1,"Native combined equipment calculation failed")
print("ExileLab combined scenario smoke test passed")
