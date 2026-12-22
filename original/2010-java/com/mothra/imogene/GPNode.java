/**
 * 
 */
package com.mothra.imogene;

import java.util.*;

/**
 * @author Harley Davis
 *
 */
public abstract class GPNode {
	
	int _nArgs;
	ArrayList<GPNode> _args;
	
	public int getNArgs() { return _nArgs; }
	
	public ArrayList<GPNode> getArgs() { return _args; }
	
	public GPNode getArg(int i) { return _args.get(i); }
	
	public abstract String getName();
	
	public abstract void initialize();
	
	public abstract void eval(int x, int y);

}
