// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The images that animals wear on someone's own island: the server breeds them, and remembers which each kind chose.
import { type Dress, type Lives, Refusal, type Stay, api } from '../../api';
import type { Cloth } from '../../creatures/garden';
import { asIs } from '../../photo';
import type { Weaver } from './coats';
import type { Keeper } from './keeper';

const idOf = (kind: number): string => `coat ${kind}`;

export class OwnWeaver implements Weaver {
  private known: Map<number, Lives['coats'][number]['image']>;
  private kinds = new Map<string, number>(); // by what they wear

  constructor(coats: Lives['coats'], private readonly keeper: Pick<Keeper, 'chosen' | 'flush'>, private readonly server: Pick<typeof api, 'young' | 'brought' | 'home'> = api) {
    this.known = new Map(coats.map(({ kind, image }) => [kind, image]));
  }

  private as(kind: number, skin: Cloth, { formula, tree }: Pick<Cloth, 'formula' | 'tree'>): Cloth {
    this.kinds.set(idOf(kind), kind);
    return { ...skin, id: idOf(kind), formula, tree };
  }

  worn = (kind: number, skin: Cloth): Cloth | undefined => {
    const image = this.known.get(kind);
    return image && this.as(kind, skin, image);
  };

  young = async (kind: number, skin: Cloth, chance: number): Promise<Cloth[]> => {
    if (asIs(skin.tree)) return []; // a photo has no genes to hand down
    try {
      return (await this.server.young(skin.formula, chance)).map((image) => this.as(kind, skin, image));
    } catch (e) {
      if (e instanceof Refusal) return []; // out of reach for now: its genes still show in the skin it had
      throw e;
    }
  };

  chosen: Weaver['chosen'] = ({ id, line, from }, { formula }) => void this.keeper.chosen({ kind: id, line, since: from, formula });

  /** What a creature that comes home wears: an image of the person's own from then on, or what its ancestor came ashore with. */
  home = async (skin: Cloth, first: Dress): Promise<Dress> => {
    const kind = await this.told(skin);
    return kind === undefined ? first : this.server.brought(kind);
  };
  /** The image of a family comes home by itself, to be kept under a name. */
  bring = async (skin: Cloth, name: string, stay: Stay): Promise<string> => (await this.server.home((await this.told(skin))!, name, stay)).image;

  /** The kind that wears an image, once the server knows that it does; none for what came ashore as it is. */
  private async told(skin: Cloth): Promise<number | undefined> {
    const kind = this.kinds.get(skin.id);
    if (kind !== undefined) await this.keeper.flush();
    return kind;
  }
}
