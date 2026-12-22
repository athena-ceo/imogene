/**
 * 
 */
package com.mothra.imogene;

/**
 * @author Harley Davis
 * 
 * Describes how the genotype is to be interpreted.  
 * GA genotypes are typically just a vector of numbers; this class has information 
 * on how to construct and interpret the vector.  This is also a factory class
 * for genotypes.
 * 
 * Genotypes for GP's are typically formulae with a root node.
 *
 */
public abstract class GenotypeDescriptor {

	/**
	 * Initialize a genotype given the previous generation (or null if none).  Methods could be:
	 * 1. Choosing a random individual (weighted by fitness) and mutating it.
     * 2. Choosing two random individuals (weighted by fitness), combining them, and mutating the result.
     * 3. Making a new random individual.
     * TODO: Need to make that somewhat generic - intermediate abstract class of GenotypeDescriptor or utility method.
     * 
	 * @param genome
	 * @param prev
	 * @param individual
	 * @param evo TODO
	 */
	public abstract void initialize(Genotype genome, Generation prev, Individual individual, Evolution evo);

	/**
	 * Creates a new genotype object appropriate for this descriptor.  A factory method.
	 * @return a new genotype
	 */
	public abstract Genotype makeGenotype();

	public String describe(Genotype genome) {
		return genome.toString();
	}
	
	public String getFormula(Genotype genome) {
		return genome.getFormula();
	}

}
