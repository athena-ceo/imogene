/**
 * 
 */
package com.mothra.imogene.reproducer;

import com.mothra.imogene.*;
import com.mothra.imogene.geneclass.Gene;

/**
 * A reproducer that chooses 2 parents & combines them.
 * 
 * @author Harley Davis
 *
 */
public class Choose2 extends Reproducer {

	/* (non-Javadoc)
	 * @see com.mothra.imogene.reproducer.Reproducer#reproduce(com.mothra.imogene.Individual, com.mothra.imogene.Evolution, com.mothra.imogene.Generation)
	 */
	@Override
	public void reproduce(Individual newInd, Evolution evolution, Generation prev) {
		Individual dad = prev.select();
		Individual mom = prev.select();
		Individual[] parents = new Individual[2];
		parents[0] = dad;
		parents[1] = mom;
		newInd.setParents(parents);
		Gene dadGene = dad.getGenome().getRoot().copy();
		Gene momGene = mom.getGenome().getRoot().copy();
		System.out.println("Choose2:  dad = " + dadGene);
		System.out.println("          mom = " + momGene);
		Gene snipGene = momGene.snip(75);
		boolean snipped = false;
		if (snipGene != null) {
			snipped = dadGene.snipIn(snipGene, 50);
		}
		System.out.println("          Snipped? " + snipped + ", " + snipGene);
		System.out.println("          new = " + dadGene);
		newInd.getGenome().setRoot(dadGene);

	}
	
	public String name() { return "Choose2"; }

}
