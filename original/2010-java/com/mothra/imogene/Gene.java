/**
 * 
 */
package com.mothra.imogene;

import java.util.*;

/**
 * @author Harley Davis
 *
 */
public abstract class Gene {
	
	int _nArgs;
	ArrayList<Gene> _args;
	GeneClass _geneClass;
	
	public int getNArgs() { return _nArgs; }
	
	public ArrayList<Gene> getArgs() { return _args; }
	
	public Gene getArg(int i) { return _args.get(i); }
	
	public String toString() { return "#<" + _geneClass.getName() + "@" + hashCode() + ">"; }
	
	public void initialize(int nArgs, GeneClass geneClass) {
		_nArgs = nArgs;
		_geneClass = geneClass;
		_args = new ArrayList<Gene>(nArgs);
	}
	
	public int eval(int x, int y) {
		return _geneClass.eval(this, x, y);
	}
	
	public GeneClass getGeneClass() { return _geneClass; }
	
	

}
