/**
 * 
 */
package com.mothra.imogene.reproducer;

import com.mothra.imogene.*;
import com.mothra.imogene.geneclass.*;

/**
 * Creates a gene from nothing.
 * 
 * Priests and cannibals, prehistoric animals
 * Everybody happy as the dead come home
 * Big Black Nemesis, parthenogenesis
 * No one move a muscle as the dead come home
 * --- Shriekback, Nemesis
 * 
 * @author Harley Davis
 *
 */
public class Parthenogenesis extends Reproducer {

	/* (non-Javadoc)
	 * @see com.mothra.imogene.reproducer.Reproducer#reproduce(com.mothra.imogene.Evolution, com.mothra.imogene.Generation)
	 */
	@Override
	public void reproduce(Individual newInd, Evolution evolution, Generation prev) {
		GeneClass gc = evolution.selectGeneClass(false);
		Gene g = gc.makeGene();
		gc.initializeRandom(evolution, g, 0, evolution.getGeneDepth());
		newInd.getGenome().setRoot(g);
	}
	
	public String name() { return "Parthenogenesis"; }

}
