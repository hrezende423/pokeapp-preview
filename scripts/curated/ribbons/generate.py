# Writes scripts/curated/ribbons/data/*.json from Bulbapedia's "List of Ribbons in the games"
# (read 2026-12-19 through the page's own MediaWiki API: the {{ribbon}} templates' 3l / 4l fields).
import json, sys, os
root = sys.argv[1]
SRC = 'https://bulbapedia.bulbagarden.net/wiki/List_of_Ribbons_in_the_games'
RS, E, FRLG = 'ruby-sapphire', 'emerald', 'firered-leafgreen'
DP, PT, HG = 'diamond-pearl', 'platinum', 'heartgold-soulsilver'

def rec(id, group, introduced, gens, source=SRC, contest=None):
    r = {'id': id, 'group': group, 'introduced': introduced, 'source': source, 'generations': gens}
    if contest: r['contest'] = contest
    return r

def g(name, how, games):
    return {'name': name, 'how': how, 'games': games}

gen3, gen4, events = [], [], []
# League
gen3.append(rec('champion', 'league', 3, {
    '3': g('Champion Ribbon', 'Enter the Hall of Fame', [RS, E, FRLG]),
    '4': g('Champion Ribbon', 'Earned in Gen 3', []),
}))
# Hoenn contests: four ranks per category (RS: Verdanturf, Fallarbor, Slateport, Lilycove; E: Lilycove)
for c in ['cool', 'beauty', 'cute', 'smart', 'tough']:
    C = c.capitalize()
    for rank, rid, where in [('Normal', '', 'Normal'), ('Super', '-super', 'Super'), ('Hyper', '-hyper', 'Hyper'), ('Master', '-master', 'Master')]:
        name = f'{C} Ribbon' + ('' if rank == 'Normal' else f' {rank}')
        gen3.append(rec(f'{c}{rid}', 'contest', 3, {
            '3': g(name, f'Win a {where} Rank {C} Contest', [RS, E]),
            '4': g(name, 'Earned in a Gen 3 contest', []),
        }, contest=c))
# Battle Tower (Gen 3)
gen3.append(rec('winning', 'tower', 3, {'3': g('Winning Ribbon', 'Clear the Battle Tower at Level 50', [RS, E]), '4': g('Winning Ribbon', 'Earned in Gen 3', [])}))
gen3.append(rec('victory', 'tower', 3, {'3': g('Victory Ribbon', 'Clear the Battle Tower at Open Level', [RS, E]), '4': g('Victory Ribbon', 'Earned in Gen 3', [])}))
# Memorial
gen3.append(rec('effort', 'memorial', 3, {
    '3': g('Effort Ribbon', 'Slateport City, at full effort values', [RS, E]),
    '4': g('Effort Ribbon', 'Sunyshore Market (DPPt) or Blackthorn City (HGSS), at full effort values', [DP, PT, HG]),
}))
gen3.append(rec('artist', 'memorial', 3, {'3': g('Artist Ribbon', 'Lilycove City museum, after a Master Rank win', [RS, E]), '4': g('Artist Ribbon', 'Earned in Gen 3', [])}))
# Gen 3 event / other-game ribbons: listed, not counted
for id, name, how in [
    ('marine', 'Marine Ribbon', 'Event distribution'),
    ('land', 'Land Ribbon', 'Event distribution'),
    ('sky', 'Sky Ribbon', 'Event distribution'),
    ('country', 'Country Ribbon', 'Pokémon Festa events'),
    ('national', 'National Ribbon', 'Purify it in Pokémon Colosseum or XD'),
    ('earth', 'Earth Ribbon', 'Mt. Battle, 100 wins (Colosseum / XD)'),
    ('world', 'World Ribbon', 'Pokémon Festa events'),
]:
    events.append(rec(id, 'event', 3, {'3': g(name, how, []), '4': g(name, how, [])}))

# Sinnoh
gen4.append(rec('sinnoh-champion', 'league', 4, {'4': g('Sinnoh Champion Ribbon', 'Beat the Sinnoh Champion', [DP, PT])}))
for c in ['cool', 'beauty', 'cute', 'smart', 'tough']:
    C = c.capitalize()
    for rank, rid in [('Normal', ''), ('Great', '-great'), ('Ultra', '-ultra'), ('Master', '-master')]:
        name = f'{C} Ribbon' + ('' if rank == 'Normal' else f' {rank}')
        gen4.append(rec(f'sinnoh-{c}{rid}', 'contest', 4, {'4': g(name, f'Win a {rank} Rank {C} Super Contest', [DP, PT])}, contest=c))
HG_NOTE = SRC + ' (the Battle Tower ribbons are for the Tower Tycoon, who is in both the Sinnoh and the Johto Battle Tower)'
for id, name, how in [
    ('ability', 'Ability Ribbon', 'Battle Tower: beat the Tower Tycoon'),
    ('great-ability', 'Great Ability Ribbon', 'Battle Tower: beat the Tower Tycoon again'),
    ('double-ability', 'Double Ability Ribbon', 'Battle Tower: Double Battles'),
    ('multi-ability', 'Multi Ability Ribbon', 'Battle Tower: Multi Battles with a partner'),
    ('pair-ability', 'Pair Ability Ribbon', 'Battle Tower: Multi Battles with a friend'),
    ('world-ability', 'World Ability Ribbon', 'Battle Tower: Wi-Fi Battle Room'),
]:
    gen4.append(rec(id, 'tower', 4, {'4': g(name, how, [DP, PT, HG])}, source=HG_NOTE))
for id, name in [('alert', 'Alert Ribbon'), ('shock', 'Shock Ribbon'), ('downcast', 'Downcast Ribbon'), ('careless', 'Careless Ribbon'), ('relax', 'Relax Ribbon'), ('snooze', 'Snooze Ribbon'), ('smile', 'Smile Ribbon')]:
    gen4.append(rec(id, 'memorial', 4, {'4': g(name, 'Julia in Sunyshore City (DPPt), or a Week Sibling (HGSS)', [DP, PT, HG])}))
for id, name in [('gorgeous', 'Gorgeous Ribbon'), ('royal', 'Royal Ribbon'), ('gorgeous-royal', 'Gorgeous Royal Ribbon')]:
    gen4.append(rec(id, 'memorial', 4, {'4': g(name, 'Buy it at the Ribbon Syndicate', [DP, PT])}))
gen4.append(rec('footprint', 'memorial', 4, {'4': g('Footprint Ribbon', 'Dr. Footstep on Route 213', [DP, PT])}))
gen4.append(rec('legend', 'memorial', 4, {'4': g('Legend Ribbon', 'Defeat Red at Mt. Silver', [HG])}))
for id, name in [('record', 'Record Ribbon'), ('classic', 'Classic Ribbon'), ('premier', 'Premier Ribbon'), ('event', 'Event Ribbon'), ('birthday', 'Birthday Ribbon'), ('special', 'Special Ribbon'), ('souvenir', 'Souvenir Ribbon'), ('wishing', 'Wishing Ribbon'), ('battle-champion', 'Battle Champion Ribbon'), ('regional-champion', 'Regional Champion Ribbon'), ('national-champion', 'National Champion Ribbon'), ('world-champion', 'World Champion Ribbon')]:
    events.append(rec(id, 'event', 4, {'4': g(name, 'Event distribution', [])}))

d = os.path.join(root, 'scripts/curated/ribbons/data')
for f in os.listdir(d):
    os.remove(os.path.join(d, f))
for name, recs in [('gen3', gen3), ('gen4', gen4), ('events', events)]:
    open(os.path.join(d, f'{name}.json'), 'w', encoding='utf8', newline='\n').write(json.dumps(recs, indent=2, ensure_ascii=False) + '\n')
def count(game):
    return sum(1 for r in gen3 + gen4 for k, v in r['generations'].items() if game in v['games'])
print({g: count(g) for g in [RS, E, FRLG, DP, PT, HG]}, len(events), 'events')
