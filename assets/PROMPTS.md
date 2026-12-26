# Prompt per i nemici (stesso stile di Gelo)

Stile comune da incollare in ogni richiesta:
> Cartoon game sprite, cel-shaded, thick dark navy outline (#1c1530), vivid saturated colors, soft gradient shading, same style as a polished mobile-game mascot. Side view, facing RIGHT, a single pose, centered, full object visible, pure white background, no text, no shadow on the ground, no extra objects. Square image.

Ogni nemico = una sola immagine. Nome file e soggetto:

| File | Soggetto |
|---|---|
| e_skiff | small wooden fishing boat with one angry little archer man in an orange parka (Arctic) |
| e_barge | heavy armored steel barge with a grumpy cannon gunner, riveted plates |
| e_raider | fast narrow raider speedboat with a screaming soldier, pointed bow, speed stripes |
| e_urchin | purple spiky sea urchin mine with two angry eyes, underwater |
| e_scarab | teal armored scarab beetle with six legs and mandibles, desert |
| e_golem | dark volcanic rock golem with glowing orange lava cracks and two small fiery eyes |
| e_icebreaker | boss: icebreaker ship, steel blue hull, a female captain in a white fur coat on the bridge, ice-ram bow |
| e_sandskiff | boss: sand-skiff with a big sail and a sultan in a turban and gold robes (male), desert style |
| e_galleon | boss: red pirate galleon with a female captain in a red coat and tricorn hat, cannons |
| e_logger | boss: lumberjack barge with a huge circular saw and a burly bearded man in a plaid shirt |
| e_driller | boss: steampunk drilling machine with a big drill, a female engineer with goggles and a hard hat |
| e_airship | boss: military airship (zeppelin) with a stern male general in a decorated uniform in the gondola |
| e_mothership | boss: alien mothership with a female empress in a glowing crown on top, purple and gold |
| e_shark | grey cartoon shark, angry, big teeth, mean eyes |
| e_mole | small robot mole with drill nose and red eyes, metal plates |
| e_missile | cartoon homing missile with a smiling shark-teeth nose cone, flame at the back |
| e_saw | spinning circular saw blade, steel with orange warning stripes |

Poi: `python tools/strip_bg.py skiff=file1.jpeg barge=file2.jpeg ...` e pubblica.

## Armatura (da rifare)
L'armatura attuale è un cilindro con un'estremità aperta: sul corpo sembra un tubo. Meglio una corazza vista di lato, chiusa, che avvolge il dorso/fianco:
> Cartoon game sprite sheet, 4x3 grid of 12 poses, white background, same style as the helmet sheet. A rounded steel back-plate / shell armor seen from the side, curved like a turtle shell, closed (no hollow opening), riveted bands, a few spikes on top. Poses: intact, intact slightly different angles x3, electric blue glow, golden, scratched, cracked, hit flash, glowing red hot, breaking apart, shattered.
