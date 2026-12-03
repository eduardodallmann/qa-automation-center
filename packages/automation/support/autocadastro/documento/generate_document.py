"""Gera frente e verso sintéticos do documento (EC ou PE) para upload em QA.

Os templates não são versionados: informe a pasta em --templates.
Requer Pillow.
"""

import argparse
import datetime
import pathlib
import unicodedata

from PIL import Image, ImageDraw, ImageFont

FONTS = ("LiberationSans-Regular.ttf", "arial.ttf")


def font(size):
    for name in FONTS:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size)


def plain(text):
    normalized = unicodedata.normalize("NFKD", text)
    return "".join(c for c in normalized if not unicodedata.combining(c)).upper()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--country", required=True, choices=("ec", "pe"))
    for name in ("templates", "output", "name", "lastname", "birthdate", "document"):
        parser.add_argument(f"--{name}", required=True)
    args = parser.parse_args()

    birthdate = datetime.datetime.strptime(args.birthdate, "%d/%m/%Y")
    name, lastname, document = plain(args.name), plain(args.lastname), args.document
    if args.country == "ec":
        months = "ENE FEB MAR ABR MAY JUN JUL AGO SEP OCT NOV DIC".split()
        date_text = f"{birthdate.day:02d} {months[birthdate.month - 1]} {birthdate.year}"
        prefix = "ci_ec"
        sides = {
            "front": [
                (name, (190, 117), 15),
                (lastname, (190, 67), 15),
                (date_text, (190, 193), 15),
                (document, (70, 307), 20),
            ],
            "back": [(document, (545, 440), 1)],
        }
    else:
        prefix = "dni_pe"
        sides = {
            "front": [
                (name, (357, 350), 35),
                (lastname, (357, 181), 35),
                (birthdate.strftime("%d %m %Y"), (357, 490), 35),
                (document, (71, 187), 40),
            ],
            "back": [
                (name, (590, 615), 40),
                (lastname, (10, 620), 40),
                (document, (260, 505), 40),
            ],
        }
    output = pathlib.Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    for side, fields in sides.items():
        template = pathlib.Path(args.templates) / f"{prefix}_{side}.png"
        image = Image.open(template).convert("RGB")
        draw = ImageDraw.Draw(image)
        for text, position, size in fields:
            draw.text(position, text, fill=(0, 0, 0), font=font(size))
        image.save(output / f"{side}.png")


if __name__ == "__main__":
    main()
