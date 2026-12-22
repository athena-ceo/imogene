/**
 * 
 */
package com.mothra.imogene;

/**
 * @author Harley Davis
 * 
 */
public class Individual {

	private FitnessEvaluator _fe;
	private int _fitness;
	private Genotype _genome;
	private GenotypeDescriptor _descriptor;
	private int _index;
	private Individual[] _parents;
	private Generation _generation;
	private Evolution _evolution;

	/**
	 * 
	 * @param gen
	 *            TODO
	 * @param prev
	 *            Previous generation. Null if none, thus first generation.
	 * @param evolution
	 *            TODO
	 */
	public void initialize(Generation gen, Generation prev, Evolution evolution) {
		setGeneration(gen);
		setEvolution(evolution);
		_descriptor.initialize(_genome, prev, this, evolution);
	}

	public int evaluateFitness() {
		_fitness = _fe.evaluateFitness(this);
		return _fitness;
	}

	public Individual(FitnessEvaluator fe, GenotypeDescriptor gd, int index,
			Individual[] parents) {
		_fe = fe;
		_descriptor = gd;
		_genome = gd.makeGenotype();
		_fitness = 1; // minimal fitness...
		setParents(parents);
		setIndex(index);
	}

	public String toString() {
		return "{Ind g=" + _generation.getIndex() + ", i=" + _index + " "
				+ _descriptor.describe(_genome) + " ==> " + getFitness()
				+ " (@" + this.hashCode() + ")}";
	}

	public String getFormula() {
		return _descriptor.getFormula(_genome);
	}

	/**
	 * @param parents
	 *            the parents to set
	 */
	public void setParents(Individual[] parents) {
		_parents = parents;
	}

	/**
	 * @return the parents
	 */
	public Individual[] getParents() {
		return _parents;
	}

	/**
	 * @param index
	 *            the index to set
	 */
	public void setIndex(int index) {
		_index = index;
	}

	/**
	 * @return the index
	 */
	public int getIndex() {
		return _index;
	}

	public int getFitness() {
		return _fitness;
	}

	/**
	 * @param generation
	 *            the generation to set
	 */
	public void setGeneration(Generation generation) {
		_generation = generation;
	}

	/**
	 * @return the generation
	 */
	public Generation getGeneration() {
		return _generation;
	}

	/**
	 * @param evolution
	 *            the evolution to set
	 */
	public void setEvolution(Evolution evolution) {
		_evolution = evolution;
	}

	/**
	 * @return the evolution
	 */
	public Evolution getEvolution() {
		return _evolution;
	}

	/**
	 * @return the Genome.
	 */
	public Genotype getGenome() {
		return _genome;
	}

	/**
	 * @param fitness
	 */
	public void setFitness(int fitness) {
		_fitness = fitness;
	}

}
