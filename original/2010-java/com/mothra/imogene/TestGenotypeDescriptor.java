/**
 * 
 */
package com.mothra.imogene;

import com.mothra.imogene.reproducer.*;

/**
 * @author Harley Davis
 *
 */
public class TestGenotypeDescriptor extends GenotypeDescriptor {

	/* (non-Javadoc)
	 * @see com.mothra.imogene.GenotypeDescriptor#initialize(com.mothra.imogene.Genotype, com.mothra.imogene.Generation, com.mothra.imogene.Individual)
	 */
	@Override
	public void initialize(Genotype genome, Generation prev, Individual individual, Evolution evo) {
		// System.out.println("TestGenotypeDescriptor.initialize: " + genome);
		Reproducer rep = null;
		if (prev == null) {
			rep = new Parthenogenesis();
		} else {
			rep = evo.selectReproducer();
		}
		System.out.println("Selected reproducer: " + rep);
		rep.reproduce(individual, evo, prev);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.GenotypeDescriptor#makeGenotype()
	 */
	@Override
	public Genotype makeGenotype() {
		return new Genotype();
	}

}
