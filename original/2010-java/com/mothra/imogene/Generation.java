/**
 * 
 */
package com.mothra.imogene;

import java.util.*;

/**
 * @author Harley Davis
 * 
 * Represents a single generation of the evolution with its own population.
 *
 */
public class Generation implements Map<Individual, Integer> 
{

	private ArrayList<Individual> _population;
    private int _popSize;
    private int _index;
    private Evolution _evolution;
    private Individual _bestGuy = null;
    private int _maxFitness = 0;
    private int _totalFitness = 0;
    private Generation _prevGeneration = null;
	
	public Generation(Evolution evolution, int populationSize, int i) {
		_evolution = evolution;
		_popSize = populationSize;
		_index = i;
	}

	public void initialize(Generation prev) {
		Evolution evo = getEvolution();
		_population = new ArrayList<Individual>(_popSize);
		FitnessEvaluator fe = evo.getFitnessEvaluator();
		GenotypeDescriptor gd = evo.getGenotypeDescriptor();
		setPrevGeneration(prev);
		for (int i = 0; i < _popSize; i++) {
			Individual ind = new Individual(fe, gd, i, null);
			ind.initialize(this, prev, evo);
			_population.add(ind);
		}
	}

	public void evaluateFitnesses() {
		int i = 0;
		for (Individual ind : _population) {
            ind.evaluateFitness();
            int fitness = ind.getFitness();
            if (_bestGuy == null || ind.getFitness() > _maxFitness) {
                _maxFitness = ind.getFitness();
                _bestGuy = ind;
            }
            _totalFitness += fitness;
            i++;
            _evolution.getController().nextIndividualEnd(_evolution, this, ind, i);
        }
	}

	public Individual getBestIndividual() {
		// TODO Auto-generated method stub
		return _bestGuy;
	}
	
	public Individual select() {
		return Util.weightedRnd(this, _totalFitness-1);
	}

	/**
	 * @param popSize the popSize to set
	 */
	public void setPopulationSize(int popSize) {
		_popSize = popSize;
	}

	/**
	 * @return the popSize
	 */
	public int getPopulationSize() {
		return _popSize;
	}

	/**
	 * @param bestGuy the bestGuy to set
	 */
	public void setBestGuy(Individual bestGuy) {
		_bestGuy = bestGuy;
	}

	/**
	 * @return the bestGuy
	 */
	public Individual getBestGuy() {
		return _bestGuy;
	}

	/**
	 * @param maxFitness the maxFitness to set
	 */
	public void setMaxFitness(int maxFitness) {
		_maxFitness = maxFitness;
	}

	/**
	 * @return the maxFitness
	 */
	public int getMaxFitness() {
		return _maxFitness;
	}

	/**
	 * @param totalFitness the totalFitness to set
	 */
	public void setTotalFitness(int totalFitness) {
		_totalFitness = totalFitness;
	}

	/**
	 * @return the totalFitness
	 */
	public int getTotalFitness() {
		return _totalFitness;
	}

	/**
	 * @param evolution the evolution to set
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
	 * @param index the index to set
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

	//@Override
	public boolean add(Individual ind) {
		return _population.add(ind);
	}

	/**
	 * @param prevGeneration the prevGeneration to set
	 */
	public void setPrevGeneration(Generation prevGeneration) {
		_prevGeneration = prevGeneration;
	}

	/**
	 * @return the prevGeneration
	 */
	public Generation getPrevGeneration() {
		return _prevGeneration;
	}

	/* (non-Javadoc)
	 * @see java.util.Map#clear()
	 */
	@Override
	public void clear() {
		_population.clear();
	}

	/* (non-Javadoc)
	 * @see java.util.Map#containsKey(java.lang.Object)
	 */
	@Override
	public boolean containsKey(Object key) {
		return _population.contains(key);
	}

	/* (non-Javadoc)
	 * @see java.util.Map#containsValue(java.lang.Object)
	 */
	@Override
	public boolean containsValue(Object value) {
		if (!(value instanceof Integer)) return false;
		int i = ((Integer)value).intValue();
		for (Individual ind : _population) {
			if (ind.getFitness() == i) return true;
		}
		return false;
	}

	/* (non-Javadoc)
	 * @see java.util.Map#entrySet()
	 */
	@Override
	public Set<java.util.Map.Entry<Individual, Integer>> entrySet() {
		// TODO Auto-generated method stub
		return null;
	}

	/* (non-Javadoc)
	 * @see java.util.Map#get(java.lang.Object)
	 */
	@Override
	public Integer get(Object key) {
		Individual ind = (Individual)key;
		return new Integer(ind.getFitness());
	}

	/* (non-Javadoc)
	 * @see java.util.Map#isEmpty()
	 */
	@Override
	public boolean isEmpty() {
		return _population.isEmpty();
	}

	/* (non-Javadoc)
	 * @see java.util.Map#keySet()
	 */
	@Override
	public Set<Individual> keySet() {
		HashSet<Individual> result = new HashSet<Individual>(_population.size());
		result.addAll(_population);
		return result;
	}

	/* (non-Javadoc)
	 * @see java.util.Map#put(java.lang.Object, java.lang.Object)
	 */
	@Override
	public Integer put(Individual key, Integer value) {
		// TODO Auto-generated method stub
		return null;
	}

	/* (non-Javadoc)
	 * @see java.util.Map#putAll(java.util.Map)
	 */
	@Override
	public void putAll(Map<? extends Individual, ? extends Integer> m) {
		// TODO Auto-generated method stub
		
	}

	/* (non-Javadoc)
	 * @see java.util.Map#remove(java.lang.Object)
	 */
	@Override
	public Integer remove(Object key) {
		// TODO Auto-generated method stub
		return null;
	}

	/* (non-Javadoc)
	 * @see java.util.Map#size()
	 */
	@Override
	public int size() {
		return _population.size();
	}

	/* (non-Javadoc)
	 * @see java.util.Map#values()
	 */
	@Override
	public Collection<Integer> values() {
		ArrayList<Integer> result = new ArrayList<Integer>(_population.size());
		for (Individual i : _population) {
			result.add(new Integer(i.getFitness()));
		}
		return result;
	}
	
	public int averageFitness() {
		int total = 0;
		for (Individual ind : _population) {
			total += ind.getFitness();
		}
		return total / _population.size();
	}

	/**
	 * Gets individual #indIndex from the generation.
	 * @param indIndex
	 * @return the individual #indIndex.
	 */
	public Individual getIndividual(int indIndex) {
		return _population.get(indIndex);
	}

}
