package com.mothra.imogene;

import java.util.*;

/**
 * A type of gene.
 * One instance per class of gene.   Each gene instance points to its class.
 * 
 * @author Harley Davis
 *
 */

public abstract class GeneClass {
	
	int _minArgs;
	int _maxArgs;
	String _name;
	String _description;
	boolean _terminal;
	
	static final Map<String, GeneClass> _geneClasses = new HashMap<String, GeneClass>();
	static final ArrayList<GeneClass> _terminalGeneClasses = new ArrayList<GeneClass>();
	
	public abstract void initializeRandom(Gene gene) throws ImoException;
	
	/**
	 * Evaluate the gene at co-ordinate (x, y), return a scalar result
	 * TODO: Genericize idea of co-ordinates.
	 * TODO: Return result should be separate method depending on return type
	 * TODO: Multiple return types.
	 * 
	 * @param gene
	 * @param x
	 * @param y
	 * @return
	 */
	public abstract int eval(Gene gene, int x, int y);
	public abstract Gene makeGene();
	
	public int getMinArgs() { return _minArgs; }
	public int getMaxArgs() { return _maxArgs; }
	public String getName() { return _name; }
	public String getDescription() { return _description; }
	
	protected GeneClass(int minArgs, int maxArgs, String name, String des) {
		_minArgs = minArgs;
		_maxArgs = maxArgs;
		_name = name;
		_description = des;
		registerGeneClass(name, this);
		if (_maxArgs == 0) {
			_terminal = true;
		}
	}
	
	public static void registerGeneClass(String name, GeneClass geneclass) {
		_geneClasses.put(name, geneclass);
		if (geneclass.getMaxArgs() == 0) {
			_terminalGeneClasses.add(geneclass);
		}
	}
	
	public static GeneClass getGeneClass(String name) {
		return _geneClasses.get(name);
	}
	
	public static ArrayList<GeneClass> terminalGeneClasses() {
		return _terminalGeneClasses;
	}

}
