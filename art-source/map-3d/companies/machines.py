"""Miniatures for the port, airfield and workshops."""
def machine(s,a):
    if s.key in ('cannon','bombard','artillery','catapult','trebuchet','rocketartillery'):
        from gunners import battery
        return battery(s)
    if a['family']=='air':
        from hangar import fly
        fly(s)
    elif a['family']=='fleet':
        if s.key in ('quadrireme','athenian_trireme','ptolemaic_flagship','punt_expedition_ship'):
            from boats import galley
            galley(s)
        elif s.key=='great_admiral':
            from boats import admiral
            admiral(s)
        elif s.key=='ironclad':
            from boats import paddleboat
            paddleboat(s)
        elif s.key in ('frigate','caravel','privateer','sea_dog'):
            from boats import rigging
            rigging(s)
        else:
            from naval import ship
            ship(s)
    elif s.key=='giantdeathrobot':
        from automata import titan
        titan(s)
    elif a['hat'] in ('timber','fabric') or s.key in ('cannon','bombard','artillery'):
        from workshop import workshop
        workshop(s)
    else:
        from vehicles import motor
        motor(s)
