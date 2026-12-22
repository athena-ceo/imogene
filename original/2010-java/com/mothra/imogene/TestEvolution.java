/**
 * 
 */
package com.mothra.imogene;

/**
 * Simple text test.
 * 
 * @author Harley Davis
 *
 */
public class TestEvolution extends Evolution {
	
	

	public TestEvolution(GenotypeDescriptor gd, int popSize, int maxGen,
			EvolutionController eg, FitnessEvaluator fe) {
		super(gd, popSize, maxGen, eg, fe);
	}
	
	
	
	public void evolve() {
		System.out.println("TestEvolution.evolve Evolving...");
		super.evolve();
		System.out.println("TestEvolution.evolve Done evolving.");
	}

}
