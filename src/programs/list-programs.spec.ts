import { InMemoryProgramRepository } from './in-memory-program-adapters';
import { ListPrograms } from './list-programs';

describe('ListPrograms', () => {
  it("P1 : Consulter la liste des programmes lorsqu'aucun programme n'a été créé retourne une liste vide", async () => {
    const listPrograms = new ListPrograms(new InMemoryProgramRepository());

    expect(await listPrograms.execute()).toEqual([]);
  });
});
