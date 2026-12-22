/**
 * 
 */
package com.mothra.imogene.reproducer;

import com.mothra.imogene.*;
import com.mothra.imogene.geneclass.Gene;

/**
 * Choose one parent to copy, based on fitness.
 * 
 * @author Harley Davis
 *
 */
public class Choose1 extends Reproducer {

	/** 
	 * Choose one parent from the previous generation based on fitnesses, then copy it.
	 * @see com.mothra.imogene.reproducer.Reproducer#reproduce(com.mothra.imogene.Evolution, com.mothra.imogene.Generation)
	 */
	@Override
	public void reproduce(Individual newInd, Evolution evolution, Generation prev) {
		Individual parent = prev.select();
		Individual[] parents = new Individual[1];
		parents[0] = parent;
		newInd.setParents(parents);
		Gene parentGenome = parent.getGenome().getRoot();
		newInd.getGenome().setRoot(parentGenome.copy());
	}
	
	public String name() { return "Choose1"; }

}
